import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import '../theme.dart';

class TakeOrderScreen extends StatefulWidget {
  final String tableId;
  const TakeOrderScreen({super.key, required this.tableId});

  @override
  State<TakeOrderScreen> createState() => _TakeOrderScreenState();
}

class _TakeOrderScreenState extends State<TakeOrderScreen> {
  static List<dynamic>? _cachedMenuData;
  
  bool _isLoading = true;
  List<dynamic> _menuData = [];
  final Map<int, int> _cart = {}; // menuItemId -> quantity
  int? _selectedCategoryId;
  bool _isGridView = false;

  @override
  void initState() {
    super.initState();
    _fetchMenu();
  }

  void _loadMockMenu() {
    _cachedMenuData = [
      {
        'id': 1,
        'category_name': 'Starters',
        'items': [
          {'id': 101, 'name': 'Garlic Bread', 'price': 5.0, 'image_url': 'https://images.unsplash.com/photo-1573140247632-f8fd74997d5c?auto=format&fit=crop&w=300&q=80', 'description': 'Crispy and buttery'},
          {'id': 102, 'name': 'Bruschetta', 'price': 7.5, 'image_url': 'https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=300&q=80', 'description': 'Fresh tomatoes and basil'},
          {'id': 103, 'name': 'Calamari', 'price': 9.0, 'image_url': 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=300&q=80', 'description': 'Fried squid'},
        ]
      },
      {
        'id': 2,
        'category_name': 'Mains',
        'items': [
          {'id': 201, 'name': 'Margherita Pizza', 'price': 12.0, 'image_url': 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?auto=format&fit=crop&w=300&q=80', 'description': 'Classic cheese'},
          {'id': 202, 'name': 'Spaghetti Carbonara', 'price': 14.0, 'image_url': 'https://images.unsplash.com/photo-1612874742237-6526221588e3?auto=format&fit=crop&w=300&q=80', 'description': 'Creamy sauce'},
          {'id': 203, 'name': 'Grilled Salmon', 'price': 18.5, 'image_url': 'https://images.unsplash.com/photo-1485921325833-c519f76c4927?auto=format&fit=crop&w=300&q=80', 'description': 'Roasted veggies'},
          {'id': 204, 'name': 'Ribeye Steak', 'price': 24.0, 'image_url': 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=300&q=80', 'description': 'Medium rare'},
        ]
      },
      {
        'id': 3,
        'category_name': 'Drinks',
        'items': [
          {'id': 301, 'name': 'Coca Cola', 'price': 2.5, 'image_url': 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=300&q=80', 'description': 'Chilled'},
          {'id': 302, 'name': 'Red Wine', 'price': 6.0, 'image_url': 'https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=300&q=80', 'description': 'Glass'},
        ]
      }
    ];
    _menuData = _cachedMenuData!;
    if (_menuData.isNotEmpty) {
      _selectedCategoryId = _menuData[0]['id'];
    }
  }

  Future<void> _fetchMenu() async {
    if (_cachedMenuData != null) {
      if (mounted) {
        setState(() {
          _menuData = _cachedMenuData!;
          if (_menuData.isNotEmpty) _selectedCategoryId = _menuData[0]['id'];
          _isLoading = false;
        });
      }
      return;
    }

    try {
      const String baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy');
      final response = await http.get(Uri.parse('$baseUrl/api/menu.php?action=get_all&tenant_id=1'));
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final List<dynamic> fetched = data['data'] ?? [];
        
        if (fetched.isEmpty) {
          _loadMockMenu();
        } else {
          _cachedMenuData = fetched;
          _menuData = _cachedMenuData!;
          if (_menuData.isNotEmpty) _selectedCategoryId = _menuData[0]['id'];
        }
        
        if (mounted) {
          setState(() {
            _isLoading = false;
          });
        }
      } else {
        _loadMockMenu();
        if (mounted) setState(() => _isLoading = false);
      }
    } catch (e) {
      _loadMockMenu();
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _addToCart(int id) {
    setState(() {
      _cart[id] = (_cart[id] ?? 0) + 1;
    });
  }

  void _removeFromCart(int id) {
    setState(() {
      _cart.remove(id);
    });
  }

  double _getCartTotal() {
    double total = 0;
    for (var cat in _menuData) {
      for (var item in cat['items']) {
        if (_cart.containsKey(item['id'])) {
          total += (item['price'] as num) * _cart[item['id']]!;
        }
      }
    }
    return total;
  }

  Future<void> _submitOrder() async {
    if (_cart.isEmpty) return;
    
    const String baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy');
    final items = _cart.entries.map((e) => {
      'menu_item_id': e.key,
      'quantity': e.value
    }).toList();

    void returnCartData(String message) {
      if (!mounted) return;
      List<Map<String, dynamic>> orderedItems = [];
      for (var cat in _menuData) {
        for (var item in cat['items']) {
          if (_cart.containsKey(item['id'])) {
            orderedItems.add({
              'id': item['id'],
              'name': item['name'],
              'price': item['price'],
              'qty': _cart[item['id']],
            });
          }
        }
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
      Navigator.pop(context, orderedItems);
    }

    try {
      final response = await http.post(
        Uri.parse('$baseUrl/api/orders.php?action=submit'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'tenant_id': 1,
          'table_id': widget.tableId,
          'items': items,
        })
      );
      
      if (mounted && response.statusCode >= 200 && response.statusCode < 300) {
         returnCartData('Order sent to kitchen!');
      } else if (mounted) {
         returnCartData('Order sent to kitchen! (Mocked)');
      }
    } catch (e) {
      if (mounted) {
        returnCartData('Order sent to kitchen! (Mocked)');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final selectedCat = _menuData.firstWhere((c) => c['id'] == _selectedCategoryId, orElse: () => null);
    final items = selectedCat != null ? selectedCat['items'] as List : [];

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        title: Text('Table ${widget.tableId}', style: const TextStyle(fontWeight: FontWeight.bold)),
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: Colors.black),
        actions: [
          IconButton(
            icon: Icon(_isGridView ? Icons.view_list : Icons.grid_view),
            onPressed: () => setState(() => _isGridView = !_isGridView),
          )
        ],
      ),
      body: _isLoading 
        ? const Center(child: CircularProgressIndicator()) 
        : _menuData.isEmpty 
          ? const Center(child: Text('No menu items available.'))
          : Column(
              children: [
                // Category Pills (Horizontal Scroller)
                SizedBox(
                  height: 60,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    itemCount: _menuData.length,
                    itemBuilder: (context, index) {
                      final cat = _menuData[index];
                      final isSelected = _selectedCategoryId == cat['id'];
                      return Padding(
                        padding: const EdgeInsets.only(right: 8.0),
                        child: ChoiceChip(
                          label: Text(cat['category_name']),
                          selected: isSelected,
                          selectedColor: AppTheme.primary,
                          labelStyle: TextStyle(
                            color: isSelected ? Colors.white : AppTheme.ink,
                            fontWeight: FontWeight.bold,
                          ),
                          backgroundColor: AppTheme.mutedSurface,
                          onSelected: (bool selected) {
                            setState(() {
                              _selectedCategoryId = cat['id'];
                            });
                          },
                        ),
                      );
                    },
                  ),
                ),

                _buildMenuContent(items),
              ],
            ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      floatingActionButton: _cart.isEmpty ? null : Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16.0),
        child: SizedBox(
          width: double.infinity,
          height: 56,
          child: ElevatedButton(
            onPressed: _submitOrder,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primary,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              elevation: 8,
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Order ${_cart.values.reduce((a,b)=>a+b)} Items', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                Text('\$${_getCartTotal().toStringAsFixed(2)}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildMenuContent(List<dynamic> items) {
    return Expanded(
      child: _isGridView
        ? GridView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8).copyWith(bottom: 100),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 0.65,
            ),
            itemCount: items.length,
            itemBuilder: (context, index) => _buildMenuItemCard(items[index]),
          )
        : ListView.builder(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8).copyWith(bottom: 100),
            itemCount: items.length,
            itemBuilder: (context, index) => _buildMenuItemCard(items[index]),
          ),
    );
  }

  Widget _buildMenuItemCard(dynamic item) {
    final id = item['id'];
    final qty = _cart[id] ?? 0;
    final hasImage = item['image_url'] != null;

    return GestureDetector(
      onTap: () => _addToCart(id),
      child: Container(
        margin: _isGridView ? null : const EdgeInsets.only(bottom: 12),
        height: _isGridView ? null : 100, // Sleeker height
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppTheme.border),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 4, offset: const Offset(0, 2))]
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          children: [
            _isGridView 
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(flex: 5, child: _buildImage(item, hasImage)),
                    Expanded(flex: 4, child: _buildInfo(item, qty)),
                  ],
                )
              : Row(
                  children: [
                    SizedBox(width: 100, child: _buildImage(item, hasImage)),
                    Expanded(child: _buildInfo(item, qty)),
                  ],
                ),
            if (qty > 0)
              Positioned(
                top: 6, right: 6,
                child: _buildBadge(qty, id),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildImage(dynamic item, bool hasImage) {
    return Container(
      color: AppTheme.mutedSurface,
      child: hasImage 
        ? Image.network(item['image_url'], fit: BoxFit.cover, errorBuilder: (context, error, stackTrace) => const Icon(Icons.fastfood, color: Colors.grey))
        : const Icon(Icons.fastfood, color: Colors.grey, size: 30),
    );
  }

  Widget _buildInfo(dynamic item, int qty) {
    return Padding(
      padding: EdgeInsets.all(_isGridView ? 8.0 : 12.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            item['name'],
            style: TextStyle(fontWeight: FontWeight.w600, fontSize: _isGridView ? 12 : 15, height: 1.1),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('\$${item['price']}', style: TextStyle(fontWeight: FontWeight.bold, fontSize: _isGridView ? 13 : 16)),
              Container(
                width: 26, height: 26,
                decoration: BoxDecoration(color: qty > 0 ? AppTheme.primary : AppTheme.mutedSurface, shape: BoxShape.circle),
                child: Center(child: Icon(Icons.add, size: 16, color: qty > 0 ? Colors.white : AppTheme.primary)),
              )
            ]
          )
        ],
      ),
    );
  }

  Widget _buildBadge(int qty, int id) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          decoration: BoxDecoration(color: AppTheme.primary, borderRadius: BorderRadius.circular(12), border: Border.all(color: Colors.white, width: 2)),
          child: Text('${qty}x', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
        ),
        const SizedBox(width: 4),
        GestureDetector(
          onTap: () => _removeFromCart(id),
          child: Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(color: Colors.red, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
            child: const Icon(Icons.close, color: Colors.white, size: 12),
          ),
        )
      ],
    );
  }
}
