import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../theme.dart';
import '../theme_provider.dart';

import '../../widgets/dashboard_app_bar.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool _isAmharic = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const DashboardAppBar(
        title: 'Settings',
        isTitleCentered: true,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildProfileHeader(),
          const SizedBox(height: 32),
          const Text(
            'PREFERENCES',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: AppTheme.secondaryText,
            ),
          ),
          const SizedBox(height: 8),
          _buildSettingsCard(
            child: Column(
              children: [
                SwitchListTile(
                  title: const Text('Language (Amharic)'),
                  subtitle: const Text('Toggle between English and Amharic'),
                  value: _isAmharic,
                  activeThumbColor: AppTheme.primary,
                  onChanged: (val) {
                    setState(() {
                      _isAmharic = val;
                    });
                  },
                ),
                const Divider(height: 1),
                Consumer<ThemeProvider>(
                  builder: (context, themeProvider, child) {
                    return SwitchListTile(
                      title: const Text('Dark Mode'),
                      subtitle: const Text('Toggle dark/light theme'),
                      value: themeProvider.isDarkMode,
                      activeThumbColor: AppTheme.primary,
                      onChanged: (val) {
                        themeProvider.toggleTheme(val);
                      },
                    );
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          const Text(
            'ACCOUNT',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: AppTheme.secondaryText,
            ),
          ),
          const SizedBox(height: 8),
          _buildSettingsCard(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.lock_outline),
                  title: const Text('Reset PIN'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    // Navigate to PIN reset
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.logout, color: AppTheme.statusRed),
                  title: const Text(
                    'Log Out',
                    style: TextStyle(color: AppTheme.statusRed),
                  ),
                  onTap: () {
                    Navigator.pushReplacementNamed(context, '/');
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildProfileHeader() {
    return Row(
      children: [
        const CircleAvatar(
          radius: 36,
          backgroundColor: AppTheme.primary,
          child: Icon(Icons.person, color: Colors.white, size: 36),
        ),
        const SizedBox(width: 16),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Abebe Kebede',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 4),
            Text(
              'Manager',
              style: TextStyle(color: AppTheme.secondaryText, fontSize: 14),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildSettingsCard({required Widget child}) {
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.border),
      ),
      child: child,
    );
  }
}
