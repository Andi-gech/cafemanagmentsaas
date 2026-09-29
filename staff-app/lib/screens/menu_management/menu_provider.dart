import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../../models/menu_category.dart';
import '../../models/menu_item.dart';

class MenuProvider extends ChangeNotifier {
  List<MenuCategory> categories = [];
  List<MenuItem> items = [];
  String? selectedCategoryId;
  bool isLoading = false;

  MenuProvider() {
    fetchMenu();
  }

  Future<void> fetchMenu() async {
    isLoading = true;
    notifyListeners();
    try {
      const String baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy');
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('authToken') ?? '';
      
      final response = await http.get(
        Uri.parse('$baseUrl/api/menu.php'),
        headers: {
          'Authorization': 'Bearer $token'
        }
      );
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final List<dynamic> flatItems = data['data'] ?? [];
        
        categories.clear();
        items.clear();
        
        final Set<String> catNames = {};
        for (var item in flatItems) {
          final catName = item['category'] ?? 'Uncategorized';
          catNames.add(catName);
          
          String? imageUrl = item['image_url'];
          if (imageUrl != null && !imageUrl.startsWith('http')) {
            imageUrl = '$baseUrl/uploads/menu/$imageUrl';
          }

          items.add(MenuItem(
            id: item['id'].toString(),
            categoryId: catName,
            name: item['name'],
            description: item['description'] ?? '',
            price: (item['price'] as num).toDouble(),
            imageUrl: imageUrl,
            isAvailable: item['is_available'] == 1,
            speed: item['prep_time'],
            portion: item['portion_size'],
            isUnlimitedStock: true, // Default to true as DB has no stock count
            stockQuantity: 0,
          ));
        }

        for (var c in catNames) {
          categories.add(MenuCategory(id: c, name: c));
        }

        if (categories.isNotEmpty) {
          selectedCategoryId = categories.first.id;
        }
      }
    } catch (e) {
      debugPrint('Error fetching menu: $e');
    }
    isLoading = false;
    notifyListeners();
  }

  void selectCategory(String id) {
    selectedCategoryId = id;
    notifyListeners();
  }

  void addCategory(String name) {
    categories.add(MenuCategory(id: name, name: name));
    notifyListeners();
  }

  void deleteCategory(String id) {
    categories.removeWhere((c) => c.id == id);
    items.removeWhere((i) => i.categoryId == id);
    if (selectedCategoryId == id) {
      selectedCategoryId = null;
    }
    notifyListeners();
  }

  void addItem(MenuItem item) {
    items.add(item);
    notifyListeners();
  }

  Future<void> deleteItem(String id) async {
    // Optimistic UI update
    final backup = List<MenuItem>.from(items);
    items.removeWhere((i) => i.id == id);
    notifyListeners();

    try {
      const String baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy');
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('authToken') ?? '';
      
      final response = await http.delete(
        Uri.parse('$baseUrl/api/menu.php'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token'
        },
        body: jsonEncode({'id': id})
      );
      if (response.statusCode != 200) throw Exception('Failed to delete');
    } catch (e) {
      items = backup; // Restore on failure
      notifyListeners();
    }
  }

  void updateItemStock(String id, int delta) {
    final index = items.indexWhere((i) => i.id == id);
    if (index != -1) {
      final item = items[index];
      final currentStock = item.stockQuantity ?? 0;
      int newStock = currentStock + delta;
      if (newStock < 0) newStock = 0;
      
      items[index] = MenuItem(
        id: item.id,
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.imageUrl,
        isAvailable: newStock > 0 || item.isUnlimitedStock,
        speed: item.speed,
        portion: item.portion,
        stockQuantity: newStock,
        isUnlimitedStock: item.isUnlimitedStock,
      );
      notifyListeners();
    }
  }

  Future<void> toggleItemAvailability(String id) async {
    final index = items.indexWhere((i) => i.id == id);
    if (index != -1) {
      final item = items[index];
      final newStatus = !item.isAvailable;
      
      items[index] = MenuItem(
        id: item.id,
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.imageUrl,
        isAvailable: newStatus,
        speed: item.speed,
        portion: item.portion,
        stockQuantity: item.stockQuantity,
        isUnlimitedStock: item.isUnlimitedStock,
      );
      notifyListeners();

      try {
        const String baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy');
        final prefs = await SharedPreferences.getInstance();
        final token = prefs.getString('authToken') ?? '';
        
        await http.post(
          Uri.parse('$baseUrl/api/menu.php'),
          headers: {
            'Authorization': 'Bearer $token'
          },
          body: {
            'id': item.id,
            'name': item.name,
            'price': item.price.toString(),
            'category': item.categoryId,
            'is_available': newStatus ? '1' : '0',
          }
        );
      } catch (e) {
        debugPrint('Error updating availability: $e');
      }
    }
  }
}
