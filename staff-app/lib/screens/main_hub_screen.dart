import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'floor_plan_screen.dart';
import 'orders_screen.dart';
import 'settings_screen.dart';
import 'analytics/analytics_screen.dart';
import 'menu_management/menu_screen.dart';

class MainHubScreen extends StatefulWidget {
  const MainHubScreen({super.key});

  @override
  State<MainHubScreen> createState() => _MainHubScreenState();
}

class _MainHubScreenState extends State<MainHubScreen> {
  int _currentIndex = 0;
  final GlobalKey<FloorPlanScreenState> _floorPlanKey = GlobalKey<FloorPlanScreenState>();
  late List<Widget> _screens = [];
  String _userRole = 'Waiter'; // Default

  @override
  void initState() {
    super.initState();
    _loadRole();
  }

  Future<void> _loadRole() async {
    final prefs = await SharedPreferences.getInstance();
    setState(() {
      _userRole = prefs.getString('userRole') ?? 'Waiter';
      _buildScreens();
    });

    final hasSeen = prefs.getBool('hasSeenFlutterTutorial') ?? false;
    if (!hasSeen) {
      if (mounted) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          _showTutorialDialog();
        });
      }
      await prefs.setBool('hasSeenFlutterTutorial', true);
    }
  }

  void _showTutorialDialog() {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          title: const Text('Welcome to the Staff App!'),
          content: const Text(
            'Here are the basic features:\n\n'
            '• Floor: View tables and manage seating.\n'
            '• Orders: Keep track of all orders.\n'
            '• Reviews: Read customer feedback.\n'
            '• Settings: Manage your account.\n\n'
            'Enjoy using the app!'
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Got it!'),
            ),
          ],
        );
      },
    );
  }

  void _buildScreens() {
    if (_userRole == 'Chef') {
      _screens = [
        const OrdersScreen(),
        const SettingsScreen(),
      ];
    } else if (_userRole == 'Waiter') {
      _screens = [
        FloorPlanScreen(key: _floorPlanKey),
        const OrdersScreen(),
        const SettingsScreen(),
      ];
    } else {
      // Manager
      _screens = [
        FloorPlanScreen(key: _floorPlanKey),
        const OrdersScreen(),
        const MenuScreen(),
        const AnalyticsScreen(),
        const SettingsScreen(),
      ];
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_screens.isEmpty) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    return Scaffold(
      extendBody: true,
      body: _screens[_currentIndex],
      bottomNavigationBar: SafeArea(
        child: _CustomBottomNavBar(
          currentIndex: _currentIndex,
          userRole: _userRole,
          onTap: (index) {
            setState(() {
              _currentIndex = index;
            });
          },
        ),
      ),
      // Mock Notification Button for Waiters/Managers only
      floatingActionButton: _userRole != 'Chef' ? FloatingActionButton(
        backgroundColor: const Color(0xFFF26522),
        onPressed: () {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: const Text('Table 02 needs assistance!'),
              action: SnackBarAction(
                label: 'Go to Table',
                onPressed: () {
                  setState(() {
                    _currentIndex = 0; // Switch to Floor tab
                  });
                  Future.delayed(const Duration(milliseconds: 300), () {
                    _floorPlanKey.currentState?.focusTable('02');
                  });
                },
              ),
            ),
          );
        },
        child: const Icon(Icons.notifications_active, color: Colors.white),
      ) : const SizedBox.shrink(),
    );
  }
}

class _CustomBottomNavBar extends StatelessWidget {
  final int currentIndex;
  final Function(int) onTap;
  final String userRole;

  const _CustomBottomNavBar({
    required this.currentIndex,
    required this.onTap,
    required this.userRole,
  });

  @override
  Widget build(BuildContext context) {
    List<Map<String, dynamic>> items = [];

    if (userRole == 'Chef') {
      items = [
        {'isImage': false, 'icon': Icons.receipt_long, 'label': 'KDS (Orders)'},
        {'isImage': false, 'icon': Icons.settings, 'label': 'Settings'},
      ];
    } else if (userRole == 'Waiter') {
      items = [
        {'isImage': true, 'wire': 'assets/icons/floor_wire.png', 'solid': 'assets/icons/floor_solid.png', 'label': 'Floor'},
        {'isImage': false, 'icon': Icons.receipt_long, 'label': 'Orders'},
        {'isImage': false, 'icon': Icons.settings, 'label': 'Settings'},
      ];
    } else {
      items = [
        {'isImage': true, 'wire': 'assets/icons/floor_wire.png', 'solid': 'assets/icons/floor_solid.png', 'label': 'Floor'},
        {'isImage': false, 'icon': Icons.receipt_long, 'label': 'Orders'},
        {'isImage': true, 'wire': 'assets/icons/menu_wire.png', 'solid': 'assets/icons/menu_solid.png', 'label': 'Menu'},
        {'isImage': true, 'wire': 'assets/icons/analysis_wire.png', 'solid': 'assets/icons/analysis_solid.png', 'label': 'Analysis'},
        {'isImage': false, 'icon': Icons.settings, 'label': 'Settings'},
      ];
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      margin: const EdgeInsets.only(left: 16, right: 16, bottom: 16),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF161616) : Colors.white,
        borderRadius: BorderRadius.circular(999),
        boxShadow: const [
          BoxShadow(
            color: Colors.black26,
            blurRadius: 16,
            offset: Offset(0, 6),
          ),
        ],
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: List.generate(items.length, (index) {
          final isActive = index == currentIndex;
          final color = isActive 
              ? Colors.white 
              : (isDark ? const Color(0xFF8A8F98) : const Color(0xFFA9B4C0));
          
          final item = items[index];
          final isImage = item['isImage'] as bool;

          return GestureDetector(
            onTap: () => onTap(index),
            behavior: HitTestBehavior.opaque,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              curve: Curves.easeOutCubic,
              padding: EdgeInsets.symmetric(
                horizontal: isActive ? 16.0 : 10.0, 
                vertical: 10.0,
              ),
              decoration: BoxDecoration(
                color: isActive ? const Color(0xFFF26522) : Colors.transparent,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (isImage) 
                    Image.asset(
                      isActive ? item['solid'] as String : item['wire'] as String,
                      width: 22,
                      height: 22,
                      color: color,
                    )
                  else
                    Icon(
                      item['icon'] as IconData,
                      color: color,
                      size: 22,
                    ),
                  if (isActive) ...[
                    const SizedBox(width: 8),
                    Text(
                      item['label'] as String,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
        }),
      ),
    );
  }
}
