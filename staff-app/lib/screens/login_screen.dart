import 'package:flutter/material.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:provider/provider.dart';
import '../theme.dart';
import '../theme_provider.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _isDeviceRegistered = false;
  bool _isLoading = true;
  String _deviceToken = '';
  
  String? _selectedProfileId;
  String? _selectedProfileName;
  String _pin = '';
  final int _pinLength = 4;

  List<dynamic> _profiles = [];

  // Device Login
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoggingIn = false;

  final String baseUrl = const String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy');

  @override
  void initState() {
    super.initState();
    _checkDeviceRegistration();
  }

  Future<void> _checkDeviceRegistration() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('deviceToken');
    if (token != null && token.isNotEmpty) {
      _deviceToken = token;
      _isDeviceRegistered = true;
      await _fetchProfiles();
    } else {
      _isDeviceRegistered = false;
    }
    setState(() {
      _isLoading = false;
    });
  }

  Future<void> _fetchProfiles() async {
    try {
      final res = await http.get(
        Uri.parse('$baseUrl/api/staff.php'),
        headers: {'Authorization': 'Bearer $_deviceToken'},
      );
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        if (data['status'] == 'success') {
          setState(() {
            _profiles = data['data'];
          });
        }
      } else if (res.statusCode == 401) {
        // Token expired or invalid
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove('deviceToken');
        setState(() {
          _isDeviceRegistered = false;
        });
      }
    } catch (e) {
      print('Error fetching profiles: $e');
    }
  }

  Future<void> _registerDevice() async {
    setState(() {
      _isLoggingIn = true;
    });
    try {
      final res = await http.post(
        Uri.parse('$baseUrl/api/auth.php?action=login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'email': _emailController.text,
          'password': _passwordController.text,
        }),
      );
      
      final data = jsonDecode(res.body);
      if (res.statusCode == 200 && data['jwt'] != null) {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('deviceToken', data['jwt']);
        
        if (data['primaryColor'] != null) {
          final colorString = data['primaryColor'].toString();
          if (colorString.startsWith('#')) {
            final hex = colorString.substring(1);
            if (hex.length == 6) {
              final color = Color(int.parse('0xFF$hex'));
              if (mounted) Provider.of<ThemeProvider>(context, listen: false).setPrimaryColor(color);
            }
          }
        }
        
        _deviceToken = data['jwt'];
        _isDeviceRegistered = true;
        await _fetchProfiles();
      } else {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(data['message'] ?? 'Login failed')));
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    } finally {
      setState(() {
        _isLoggingIn = false;
      });
    }
  }

  void _onKeypadTap(String value) {
    if (_pin.length < _pinLength) {
      setState(() {
        _pin += value;
      });
      if (_pin.length == _pinLength) {
        _performPinLogin();
      }
    }
  }

  Future<void> _performPinLogin() async {
    try {
      final res = await http.post(
        Uri.parse('$baseUrl/api/auth.php?action=pin_login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'pin': _pin,
          'user_id': _selectedProfileId,
        }),
      );
      
      if (!mounted) return;
      
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        final token = data['token'];
        final role = data['user']['role'];
        
        if (data['primaryColor'] != null) {
          final colorString = data['primaryColor'].toString();
          if (colorString.startsWith('#')) {
            final hex = colorString.substring(1);
            if (hex.length == 6) {
              final color = Color(int.parse('0xFF$hex'));
              if (mounted) Provider.of<ThemeProvider>(context, listen: false).setPrimaryColor(color);
            }
          }
        }
        
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('authToken', token);
        await prefs.setString('userRole', role);
        await prefs.setBool('isAuth', true);
        if (!mounted) return;
        Navigator.pushReplacementNamed(context, '/hub');
      } else {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Invalid PIN')));
        setState(() {
          _pin = '';
        });
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
      setState(() {
        _pin = '';
      });
    }
  }

  void _onBackspaceTap() {
    if (_pin.isNotEmpty) {
      setState(() {
        _pin = _pin.substring(0, _pin.length - 1);
      });
    }
  }

  void _logoutDevice() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('deviceToken');
    setState(() {
      _isDeviceRegistered = false;
      _profiles = [];
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (!_isDeviceRegistered) {
      return _buildDeviceRegistration();
    }
    if (_selectedProfileId == null) {
      return _buildProfileSelection();
    }
    return _buildPinEntry();
  }

  Widget _buildDeviceRegistration() {
    return Scaffold(
      appBar: AppBar(title: const Text('Device Setup')),
      body: Center(
        child: Container(
          constraints: const BoxConstraints(maxWidth: 400),
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.restaurant, size: 64, color: AppTheme.primary),
              const SizedBox(height: 24),
              const Text('Register Device to Restaurant', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              const Text('Please login with a Manager or Owner account to bind this tablet.', textAlign: TextAlign.center, style: TextStyle(color: Colors.grey)),
              const SizedBox(height: 32),
              TextField(
                controller: _emailController,
                decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder()),
                keyboardType: TextInputType.emailAddress,
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _passwordController,
                decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
                obscureText: true,
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: _isLoggingIn ? null : _registerDevice,
                  style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary, foregroundColor: Colors.white),
                  child: _isLoggingIn ? const CircularProgressIndicator(color: Colors.white) : const Text('Register Device'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProfileSelection() {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Select Profile'),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: _logoutDevice,
            tooltip: 'Unregister Device',
          )
        ],
      ),
      body: _profiles.isEmpty 
          ? const Center(child: Text('No staff found. Please add staff in the dashboard.'))
          : GridView.builder(
              padding: const EdgeInsets.all(16),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                mainAxisSpacing: 16,
                crossAxisSpacing: 16,
                childAspectRatio: 1,
              ),
              itemCount: _profiles.length,
              itemBuilder: (context, index) {
                final profile = _profiles[index];
                return InkWell(
                  onTap: () {
                    setState(() {
                      _selectedProfileId = profile['id'].toString();
                      _selectedProfileName = profile['name'];
                      _pin = '';
                    });
                  },
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppTheme.mutedSurface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppTheme.border),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const CircleAvatar(
                          radius: 32,
                          backgroundColor: AppTheme.primary,
                          child: Icon(Icons.person, color: Colors.white, size: 32),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          profile['name'],
                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          profile['role'].toString().toUpperCase(),
                          style: TextStyle(color: AppTheme.secondaryText, fontSize: 12, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }

  Widget _buildPinEntry() {
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            setState(() {
              _selectedProfileId = null;
              _selectedProfileName = null;
              _pin = '';
            });
          },
        ),
        title: Text('Welcome, $_selectedProfileName'),
      ),
      body: SafeArea(
        child: Column(
          children: [
            const Spacer(),
            const Text(
              'Enter your PIN',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 32),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(
                _pinLength,
                (index) => Container(
                  margin: const EdgeInsets.symmetric(horizontal: 8),
                  width: 20,
                  height: 20,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: index < _pin.length ? AppTheme.primary : AppTheme.border,
                  ),
                ),
              ),
            ),
            const Spacer(),
            _buildKeypad(),
            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

  Widget _buildKeypad() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 48),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _keypadButton('1'),
              _keypadButton('2'),
              _keypadButton('3'),
            ],
          ),
          const SizedBox(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _keypadButton('4'),
              _keypadButton('5'),
              _keypadButton('6'),
            ],
          ),
          const SizedBox(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _keypadButton('7'),
              _keypadButton('8'),
              _keypadButton('9'),
            ],
          ),
          const SizedBox(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const SizedBox(width: 72),
              _keypadButton('0'),
              SizedBox(
                width: 72,
                height: 72,
                child: IconButton(
                  onPressed: _onBackspaceTap,
                  icon: const Icon(Icons.backspace_outlined, size: 32),
                  color: AppTheme.secondaryText,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _keypadButton(String number) {
    return InkWell(
      onTap: () => _onKeypadTap(number),
      borderRadius: BorderRadius.circular(36),
      child: Container(
        width: 72,
        height: 72,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: AppTheme.mutedSurface,
        ),
        alignment: Alignment.center,
        child: Text(
          number,
          style: const TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
        ),
      ),
    );
  }
}
