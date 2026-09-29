import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../theme.dart';
import '../widgets/dashboard_app_bar.dart';

class OrderItem {
  final String id;
  final String tableName;
  final String itemName;
  final String time;
  final String category;
  bool isDone;

  OrderItem({
    required this.id,
    required this.tableName,
    required this.itemName,
    required this.time,
    this.category = 'Food',
    this.isDone = false,
  });
}

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  String _userRole = 'Waiter';
  Timer? _timer;
  List<OrderItem> _orders = [];
  bool _isLoading = true;

  static const String baseUrl = 'http://localhost:3000/api/legacy/api';

  @override
  void initState() {
    super.initState();
    _loadRole();
    _startPolling();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _loadRole() async {
    final prefs = await SharedPreferences.getInstance();
    setState(() {
      _userRole = prefs.getString('userRole') ?? 'Waiter';
    });
  }

  void _startPolling() {
    _fetchOrders();
    _timer = Timer.periodic(const Duration(seconds: 3), (timer) {
      _fetchOrders();
    });
  }

  Future<void> _fetchOrders() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('authToken') ?? 'mock-jwt-token';
      
      final res = await http.get(
        Uri.parse('$baseUrl/polling.php'),
        headers: {'Authorization': 'Bearer $token'},
      );
      
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        if (data['kitchen_orders'] != null) {
          final fetched = (data['kitchen_orders'] as List).map((o) => OrderItem(
            id: o['id'].toString(),
            tableName: o['table_number'].toString(),
            itemName: 'Order #${o['id']}',
            time: 'Just now',
            category: o['category']?.toString() ?? 'Food',
          )).toList();
          
          setState(() {
            _orders = fetched;
            _isLoading = false;
          });
        }
      }
    } catch (e) {
      debugPrint('Polling error: $e');
    }
  }

  Future<void> _markOrderDone(String orderId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('authToken') ?? 'mock-jwt-token';
      
      final res = await http.post(
        Uri.parse('$baseUrl/orders.php?action=done'),
        body: jsonEncode({'order_id': orderId}),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token'
        },
      );
      if (res.statusCode == 200) {
        _fetchOrders();
      }
    } catch (e) {
      debugPrint('Mark done error: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final pendingOrders = _orders.where((o) => !o.isDone).toList();

    Widget bodyContent;
    if (_userRole == 'Chef') {
      final kitchenOrders = pendingOrders.where((o) => o.category != 'Drink' && o.category != 'Barista').toList();
      final baristaOrders = pendingOrders.where((o) => o.category == 'Drink' || o.category == 'Barista').toList();
      
      bodyContent = DefaultTabController(
        length: 2,
        child: Column(
          children: [
            const TabBar(
              tabs: [
                Tab(text: 'Kitchen'),
                Tab(text: 'Barista'),
              ],
              labelColor: AppTheme.primary,
              unselectedLabelColor: AppTheme.secondaryText,
              indicatorColor: AppTheme.primary,
            ),
            Expanded(
              child: TabBarView(
                children: [
                  _buildOrdersList(kitchenOrders),
                  _buildOrdersList(baristaOrders),
                ],
              ),
            ),
          ],
        ),
      );
    } else {
      bodyContent = _buildOrdersList(pendingOrders);
    }

    return Scaffold(
      appBar: DashboardAppBar(
        title: _userRole == 'Chef' ? 'Kitchen / Barista Display' : 'Live Orders',
        isTitleCentered: true,
      ),
      body: bodyContent,
    );
  }

  Widget _buildOrdersList(List<OrderItem> orders) {
    if (orders.isEmpty) {
      return _buildEmptyState();
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: orders.length,
      separatorBuilder: (context, index) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        return _buildOrderCard(orders[index]);
      },
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.check_circle_outline, size: 64, color: AppTheme.statusTeal),
          const SizedBox(height: 16),
          const Text('All caught up!', style: TextStyle(fontSize: 18)),
          const SizedBox(height: 8),
          Text(
            'No pending orders in the kitchen.',
            style: TextStyle(color: AppTheme.secondaryText),
          ),
        ],
      ),
    );
  }

  Widget _buildOrderCard(OrderItem order) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: AppTheme.mutedSurface,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              order.tableName,
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  order.itemName,
                  style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16),
                ),
                const SizedBox(height: 4),
                Text(
                  order.time,
                  style: TextStyle(color: AppTheme.secondaryText, fontSize: 12),
                ),
              ],
            ),
          ),
          const SizedBox(width: 16),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.statusTeal,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onPressed: () {
              setState(() {
                order.isDone = true;
              });
              _markOrderDone(order.id);
            },
            child: Text(_userRole == 'Chef' ? 'Mark Ready' : 'Mark Served'),
          ),
        ],
      ),
    );
  }
}

