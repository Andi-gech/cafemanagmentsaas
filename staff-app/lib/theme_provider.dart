import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ThemeProvider extends ChangeNotifier {
  ThemeMode _themeMode = ThemeMode.system;
  Color? _primaryColor;

  ThemeMode get themeMode => _themeMode;
  Color get primaryColor => _primaryColor ?? const Color(0xFFF26521);

  ThemeProvider() {
    _loadTheme();
  }

  bool get isDarkMode {
    return _themeMode == ThemeMode.dark;
  }

  void toggleTheme(bool isDark) async {
    _themeMode = isDark ? ThemeMode.dark : ThemeMode.light;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('isDarkMode', isDark);
  }

  void setPrimaryColor(Color color) async {
    _primaryColor = color;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setInt('primaryColor', color.value);
  }

  Future<void> _loadTheme() async {
    final prefs = await SharedPreferences.getInstance();
    final isDark = prefs.getBool('isDarkMode');
    final colorValue = prefs.getInt('primaryColor');
    
    if (colorValue != null) {
      _primaryColor = Color(colorValue);
    }
    
    if (isDark != null) {
      _themeMode = isDark ? ThemeMode.dark : ThemeMode.light;
    }
    
    notifyListeners();
  }
}
