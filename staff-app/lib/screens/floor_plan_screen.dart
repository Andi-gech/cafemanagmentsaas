import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import '../theme.dart';
import '../widgets/dashboard_app_bar.dart';
import 'take_order_screen.dart';

class TableModel {
  final String id;
  final String name;
  Color statusColor;
  double x;
  double y;
  String shape;
  List<Map<String, dynamic>> orders;

  TableModel({
    required this.id,
    required this.name,
    required this.statusColor,
    required this.x,
    required this.y,
    this.shape = 'circle',
    this.orders = const [],
  });
}

class RoomModel {
  final String id;
  final String name;
  final List<TableModel> tables;

  RoomModel({required this.id, required this.name, required this.tables});
}

class FloorPlanScreen extends StatefulWidget {
  const FloorPlanScreen({super.key});

  @override
  State<FloorPlanScreen> createState() => FloorPlanScreenState();
}

class FloorPlanScreenState extends State<FloorPlanScreen> {
  late PageController _pageController;
  int _currentRoomIndex = 0;
  double _dragStartX = 0;
  double _dragStartY = 0;
  String? _draggingTableId;
  
  final List<RoomModel> _rooms = [
    RoomModel(
      id: 'R1',
      name: 'Main Hall',
      tables: [
        TableModel(id: '01', name: '01', statusColor: AppTheme.statusTeal, x: 100, y: 100, shape: 'circle'),
        TableModel(id: '02', name: '02', statusColor: AppTheme.statusTeal, x: 250, y: 150, shape: 'rectangle'),
      ],
    ),
    RoomModel(
      id: 'R2',
      name: 'Patio',
      tables: [
        TableModel(id: '03', name: '03', statusColor: AppTheme.statusTeal, x: 80, y: 80, shape: 'circle'),
      ],
    ),
  ];

  bool _isLocked = true;

  @override
  void initState() {
    super.initState();
    _pageController = PageController();
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }



  void focusTable(String tableId) {
    int targetRoomIndex = -1;
    TableModel? targetTable;

    for (int i = 0; i < _rooms.length; i++) {
      for (var t in _rooms[i].tables) {
        if (t.id == tableId) {
          targetRoomIndex = i;
          targetTable = t;
          break;
        }
      }
      if (targetTable != null) break;
    }

    if (targetTable != null && targetRoomIndex != -1) {
      if (_currentRoomIndex != targetRoomIndex) {
        _pageController.animateToPage(
          targetRoomIndex,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
      setState(() {
        targetTable!.statusColor = AppTheme.statusRed; // Show calling state
      });
      Future.delayed(const Duration(milliseconds: 350), () {
        _showTableDetails(targetTable!);
      });
    }
  }

  void _addTable(String shape) {
    setState(() {
      final room = _rooms[_currentRoomIndex];
      
      if (shape == 'door') {
        room.tables.add(
          TableModel(
            id: 'Door ${room.tables.length}',
            name: 'Door',
            statusColor: Colors.brown,
            x: 150,
            y: 50,
            shape: shape,
          ),
        );
      } else {
        int maxId = 0;
        for (var t in room.tables) {
          if (t.shape != 'door') {
            final idNum = int.tryParse(t.id) ?? 0;
            if (idNum > maxId) maxId = idNum;
          }
        }
        final newId = '${maxId + 1}'.padLeft(2, '0');
        
        room.tables.add(
          TableModel(
            id: newId,
            name: newId,
            statusColor: AppTheme.statusTeal,
            x: 100,
            y: 100,
            shape: shape,
          ),
        );
      }
    });
  }

  void _addNewRoom() {
    setState(() {
      final newRoomNum = _rooms.length + 1;
      _rooms.add(RoomModel(
        id: 'R$newRoomNum',
        name: 'Room $newRoomNum',
        tables: [],
      ));
    });
    Future.delayed(const Duration(milliseconds: 100), () {
      if (_pageController.hasClients) {
        _pageController.animateToPage(
          _rooms.length - 1,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: DashboardAppBar(
        title: 'Floor Plan - ${_rooms[_currentRoomIndex].name}',
        isTitleCentered: false,
        actions: [
          IconButton(
            icon: Icon(_isLocked ? Icons.lock : Icons.lock_open),
            onPressed: () {
              setState(() {
                _isLocked = !_isLocked;
              });
            },
          ),
          PopupMenuButton<String>(
            icon: const Icon(Icons.add),
            onSelected: (value) {
              _addTable(value);
            },
            itemBuilder: (context) => [
              const PopupMenuItem(
                value: 'circle',
                child: Row(
                  children: [
                    Icon(Icons.circle_outlined),
                    SizedBox(width: 8),
                    Text('Circle'),
                  ],
                ),
              ),
              const PopupMenuItem(
                value: 'rectangle',
                child: Row(
                  children: [
                    Icon(Icons.crop_square),
                    SizedBox(width: 8),
                    Text('Rectangle'),
                  ],
                ),
              ),
              const PopupMenuItem(
                value: 'door',
                child: Row(
                  children: [
                    Icon(Icons.door_sliding_outlined),
                    SizedBox(width: 8),
                    Text('Door'),
                  ],
                ),
              ),
            ],
          )
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: Stack(
              children: [
                PageView.builder(
                  controller: _pageController,
                  onPageChanged: (index) {
                    setState(() {
                      _currentRoomIndex = index;
                    });
                  },
                  itemCount: _rooms.length,
                  itemBuilder: (context, index) {
                    final room = _rooms[index];
                    return _buildRoomMap(room);
                  },
                ),
                Positioned(
                  top: 16,
                  left: 16,
                  right: 16,
                  child: _buildLegend(),
                ),
              ],
            ),
          ),
          _buildRoomIndicator(),
        ],
      ),
    );
  }

  Widget _buildRoomMap(RoomModel room) {
    return LayoutBuilder(
      builder: (context, constraints) {
        return InteractiveViewer(
          boundaryMargin: EdgeInsets.zero,
          minScale: 1.0,
          maxScale: 3.0,
          constrained: true,
          child: Container(
            width: constraints.maxWidth,
            height: constraints.maxHeight,
            margin: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppTheme.surface,
              border: Border.all(color: AppTheme.border, width: 4),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Stack(
              clipBehavior: Clip.none,
              children: room.tables.map((table) {
          return Positioned(
            left: table.x,
            top: table.y,
            child: GestureDetector(
              onLongPressStart: _isLocked
                  ? null
                  : (details) {
                      HapticFeedback.heavyImpact(); // Vibrate when drag activates
                      setState(() {
                        _dragStartX = table.x;
                        _dragStartY = table.y;
                        _draggingTableId = table.id;
                      });
                    },
              onLongPressMoveUpdate: _isLocked
                  ? null
                  : (details) {
                      setState(() {
                        table.x = _dragStartX + details.localOffsetFromOrigin.dx;
                        table.y = _dragStartY + details.localOffsetFromOrigin.dy;
                      });
                    },
              onLongPressEnd: _isLocked
                  ? null
                  : (details) {
                      setState(() {
                        _draggingTableId = null;
                      });
                    },
              onTap: () {
                if (table.shape != 'door') {
                  if (table.orders.isEmpty && table.statusColor != AppTheme.statusRed) {
                    // Empty table (no orders and no call) -> go straight to take order
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (context) => TakeOrderScreen(tableId: table.id)),
                    ).then((result) {
                      if (result != null && result is List<Map<String, dynamic>>) {
                        setState(() {
                          table.orders = List.from(table.orders)..addAll(result);
                          table.statusColor = AppTheme.statusBlue; // Mark Occupied
                        });
                      }
                    });
                  } else {
                    // Has orders or is calling -> show modal
                    _showTableDetails(table);
                  }
                }
              },
              child: table.shape == 'door'
                  ? AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: 80,
                      height: 16,
                      decoration: BoxDecoration(
                        color: Colors.brown.shade400,
                        borderRadius: BorderRadius.circular(4),
                        boxShadow: _draggingTableId == table.id
                            ? const [
                                BoxShadow(
                                  color: Colors.black45,
                                  blurRadius: 16,
                                  spreadRadius: 2,
                                  offset: Offset(0, 8),
                                )
                              ]
                            : const [
                                BoxShadow(
                                  color: Colors.black26,
                                  blurRadius: 2,
                                  offset: Offset(0, 2),
                                )
                              ],
                      ),
                    )
                  : AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: table.shape == 'rectangle' ? 100 : 70,
                      height: 70,
                      decoration: BoxDecoration(
                        color: table.statusColor,
                        shape: table.shape == 'circle' ? BoxShape.circle : BoxShape.rectangle,
                        borderRadius: table.shape == 'rectangle' ? BorderRadius.circular(12) : null,
                        boxShadow: _draggingTableId == table.id
                            ? const [
                                BoxShadow(
                                  color: Colors.black45,
                                  blurRadius: 16,
                                  spreadRadius: 2,
                                  offset: Offset(0, 8),
                                )
                              ]
                            : const [
                                BoxShadow(
                                  color: Colors.black26,
                                  blurRadius: 4,
                                  offset: Offset(0, 2),
                                )
                              ],
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        table.id,
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                        ),
                      ),
                    ),
            ),
          );
          }).toList(),
        ),
      ),
    );
    },
  );
}

  Widget _buildRoomIndicator() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16.0, top: 8.0),
      child: Center(
        child: SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(30),
              boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ..._rooms.asMap().entries.map((entry) {
                  final index = entry.key;
                  final room = entry.value;
                  final isSelected = _currentRoomIndex == index;
                  return GestureDetector(
                    onTap: () {
                      _pageController.animateToPage(
                        index,
                        duration: const Duration(milliseconds: 300),
                        curve: Curves.easeInOut,
                      );
                    },
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      margin: EdgeInsets.only(right: index == _rooms.length - 1 ? 0 : 8),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(
                        color: isSelected ? AppTheme.primary : Colors.transparent,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        room.name,
                        style: TextStyle(
                          color: isSelected ? Colors.white : AppTheme.ink,
                          fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  );
                }),
                if (!_isLocked) ...[
                  const SizedBox(width: 8),
                  GestureDetector(
                    onTap: _addNewRoom,
                    child: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: AppTheme.mutedSurface,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.add, size: 20, color: AppTheme.primary),
                    ),
                  ),
                ]
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLegend() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: AppTheme.surface.withValues(alpha: 0.9),
        borderRadius: BorderRadius.circular(24),
        boxShadow: const [
          BoxShadow(
            color: Colors.black12,
            blurRadius: 8,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          _legendItem(AppTheme.statusRed, 'Calling'),
          _legendItem(AppTheme.statusBlue, 'Occupied'),
          _legendItem(AppTheme.statusTeal, 'Empty'),
        ],
      ),
    );
  }

  Widget _legendItem(Color color, String label) {
    return Row(
      children: [
        Container(
          width: 16,
          height: 16,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 8),
        Text(label, style: const TextStyle(fontSize: 12)),
      ],
    );
  }

  void _showTableDetails(TableModel table) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (context) {
        final totalAmount = table.orders.fold<double>(0, (sum, item) => sum + ((item['price'] as num) * (item['qty'] as num)));
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Table ${table.id}',
                  style: Theme.of(context).textTheme.displayMedium,
                ),
                const SizedBox(height: 16),
                
                if (table.orders.isNotEmpty) ...[
                  const Text('Current Orders:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  const SizedBox(height: 8),
                  Container(
                    constraints: const BoxConstraints(maxHeight: 200),
                    child: ListView.builder(
                      shrinkWrap: true,
                      itemCount: table.orders.length,
                      itemBuilder: (context, index) {
                        final order = table.orders[index];
                        return ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(order['name']),
                          trailing: Text('${order['qty']}x   \$${order['price']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                        );
                      },
                    ),
                  ),
                  const Divider(),
                  Text(
                    'Total: \$${totalAmount.toStringAsFixed(2)}',
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                    textAlign: TextAlign.right,
                  ),
                  const SizedBox(height: 16),
                ],

                if (table.statusColor == AppTheme.statusRed)
                  ElevatedButton(
                    onPressed: () async {
                      try {
                        final res = await http.post(
                          Uri.parse('http://localhost:3000/api/legacy/api/orders.php?action=claim'),
                          body: '{"table_id": "${table.id}"}',
                          headers: {'Content-Type': 'application/json'},
                        );
                        if (res.statusCode == 200) {
                          setState(() {
                            table.statusColor = AppTheme.statusBlue; // Claimed
                          });
                        }
                      } catch (e) {
                        debugPrint('Claim error: $e');
                      }
                      if (!context.mounted) return;
                      Navigator.pop(context);
                    },
                    style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary, foregroundColor: Colors.white),
                    child: const Text('Acknowledge Call'),
                  ),
                if (table.statusColor == AppTheme.statusOrange) // Web app order pending
                  ElevatedButton(
                    onPressed: () {
                      setState(() {
                        table.statusColor = AppTheme.statusBlue; // Approved
                      });
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Order approved and sent to kitchen')));
                      Navigator.pop(context);
                    },
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.green, foregroundColor: Colors.white),
                    child: const Text('Approve Web Order'),
                  ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primary,
                          foregroundColor: Colors.white,
                        ),
                        onPressed: () {
                          Navigator.pop(context);
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (context) => TakeOrderScreen(tableId: table.id)),
                          ).then((result) {
                            if (result != null && result is List<Map<String, dynamic>>) {
                              setState(() {
                                table.orders = List.from(table.orders)..addAll(result);
                                table.statusColor = AppTheme.statusBlue; // Mark Occupied
                              });
                            }
                          });
                        },
                        child: const Text('Add Order'),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.mutedSurface,
                          foregroundColor: AppTheme.ink,
                        ),
                        onPressed: () {
                          setState(() {
                            table.orders.clear();
                            table.statusColor = AppTheme.statusTeal; // Clear table
                          });
                          Navigator.pop(context);
                        },
                        child: Text(table.orders.isEmpty ? 'Clear Table' : 'Settle \$${totalAmount.toStringAsFixed(2)}'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
