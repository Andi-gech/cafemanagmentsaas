import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:staff_app/theme_provider.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  test('ThemeProvider initial color is default and updates correctly', () async {
    final themeProvider = ThemeProvider();
    
    // Initial default
    expect(themeProvider.primaryColor, const Color(0xFFF26521));

    // Update color
    const newColor = Color(0xFF3B82F6);
    themeProvider.setPrimaryColor(newColor);
    
    expect(themeProvider.primaryColor, newColor);
  });
}
