import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'menu_provider.dart';
import '../../theme.dart';
import '../../models/menu_item.dart';

import '../../widgets/dashboard_app_bar.dart';

class MenuScreen extends StatelessWidget {
  const MenuScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: DashboardAppBar(
        title: 'Menu Management',
        isTitleCentered: false,
        actions: [
          IconButton(icon: const Icon(Icons.settings), onPressed: () {}),
        ],
      ),
      body: Consumer<MenuProvider>(
        builder: (context, provider, child) {
          return Column(
            children: [
              // Categories List
              SizedBox(
                height: 50,
                child: ListView.builder(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: provider.categories.length + 1,
                  itemBuilder: (context, index) {
                    if (index == provider.categories.length) {
                      return IconButton(
                        icon: const Icon(Icons.add_circle, color: AppTheme.primary),
                        onPressed: () => _showAddCategoryDialog(context),
                      );
                    }
                    final category = provider.categories[index];
                    final isSelected = provider.selectedCategoryId == category.id;
                    return GestureDetector(
                      onTap: () => provider.selectCategory(category.id),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                        margin: const EdgeInsets.only(right: 8),
                        decoration: BoxDecoration(
                          color: isSelected ? AppTheme.primary : AppTheme.mutedSurface,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          category.name,
                          style: TextStyle(
                            color: isSelected ? Colors.white : AppTheme.ink,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),
              // Items List
              Expanded(
                child: provider.selectedCategoryId == null
                    ? const Center(child: Text('Select a category'))
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 16).copyWith(bottom: 100),
                        itemCount: provider.items.where((i) => i.categoryId == provider.selectedCategoryId).length,
                        itemBuilder: (context, index) {
                          final item = provider.items.where((i) => i.categoryId == provider.selectedCategoryId).toList()[index];
                          return _buildItemRow(context, item, provider);
                        },
                      ),
              ),
            ],
          );
        },
      ),
      floatingActionButton: Consumer<MenuProvider>(
        builder: (context, provider, child) {
          if (provider.selectedCategoryId == null) return const SizedBox.shrink();
          return FloatingActionButton(
            backgroundColor: AppTheme.primary,
            onPressed: () => _showAddItemDialog(context, provider.selectedCategoryId!),
            child: const Icon(Icons.add, color: Colors.white),
          );
        },
      ),
    );
  }

  Widget _buildItemRow(BuildContext context, MenuItem item, MenuProvider provider) {
    return GestureDetector(
      onTap: () => _showEditItemModal(context, item, provider),
      child: Container(
        margin: const EdgeInsets.only(bottom: 16),
        child: Row(
          children: [
            // Thumbnail
            Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppTheme.mutedSurface,
                image: item.imageUrl != null ? DecorationImage(image: NetworkImage(item.imageUrl!), fit: BoxFit.cover) : null,
              ),
              child: item.imageUrl == null ? const Icon(Icons.fastfood, color: Colors.grey) : null,
            ),
            const SizedBox(width: 16),
            // Details
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  if (item.speed != null || item.portion != null)
                    Row(
                      children: [
                        if (item.speed != null)
                          Container(
                            margin: const EdgeInsets.only(right: 8, top: 4),
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(color: AppTheme.mutedSurface, borderRadius: BorderRadius.circular(4)),
                            child: Text(item.speed!, style: const TextStyle(fontSize: 10, color: AppTheme.secondaryText)),
                          ),
                        if (item.portion != null)
                          Container(
                            margin: const EdgeInsets.only(top: 4),
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(color: AppTheme.mutedSurface, borderRadius: BorderRadius.circular(4)),
                            child: Text(item.portion!, style: const TextStyle(fontSize: 10, color: AppTheme.secondaryText)),
                          ),
                      ],
                    ),
                ],
              ),
            ),
            // Right Control
            item.isUnlimitedStock
              ? Switch(
                  value: item.isAvailable,
                  activeThumbColor: AppTheme.primary,
                  onChanged: (val) => provider.toggleItemAvailability(item.id),
                )
              : Row(
                  children: [
                    IconButton(
                      icon: const Icon(Icons.remove_circle_outline, color: AppTheme.secondaryText),
                      onPressed: () => provider.updateItemStock(item.id, -1),
                    ),
                    Text('${item.stockQuantity ?? 0}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                    IconButton(
                      icon: const Icon(Icons.add_circle_outline, color: AppTheme.primary),
                      onPressed: () => provider.updateItemStock(item.id, 1),
                    ),
                  ],
                ),
          ],
        ),
      ),
    );
  }

  void _showAddCategoryDialog(BuildContext context) {
    final controller = TextEditingController();
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Add Category'),
        content: TextField(controller: controller, decoration: const InputDecoration(labelText: 'Category Name')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              if (controller.text.isNotEmpty) {
                context.read<MenuProvider>().addCategory(controller.text);
              }
              Navigator.pop(context);
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  void _showAddItemDialog(BuildContext context, String categoryId) {
    final nameController = TextEditingController();
    final priceController = TextEditingController();
    
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Add Item'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameController, decoration: const InputDecoration(labelText: 'Name')),
              TextField(
                controller: priceController, 
                decoration: const InputDecoration(labelText: 'Price'),
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              final price = double.tryParse(priceController.text) ?? 0.0;
              if (nameController.text.isNotEmpty && price > 0) {
                final newItem = MenuItem(
                  id: DateTime.now().millisecondsSinceEpoch.toString(),
                  categoryId: categoryId,
                  name: nameController.text,
                  description: '',
                  price: price,
                  isUnlimitedStock: true, // Default to true
                );
                context.read<MenuProvider>().addItem(newItem);
              }
              Navigator.pop(context);
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  void _showEditItemModal(BuildContext context, MenuItem item, MenuProvider provider) {
    final nameController = TextEditingController(text: item.name);
    final priceController = TextEditingController(text: item.price.toString());
    bool isUnlimited = item.isUnlimitedStock;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) {
          return Container(
            height: MediaQuery.of(context).size.height * 0.8,
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
            ),
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40, height: 4,
                    margin: const EdgeInsets.only(bottom: 24),
                    decoration: BoxDecoration(color: Colors.grey[300], borderRadius: BorderRadius.circular(2)),
                  ),
                ),
                // Header Image
                Center(
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Container(
                        width: 120, height: 120,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: AppTheme.mutedSurface,
                          image: item.imageUrl != null ? DecorationImage(image: NetworkImage(item.imageUrl!), fit: BoxFit.cover) : null,
                        ),
                        child: item.imageUrl == null ? const Icon(Icons.fastfood, size: 50, color: Colors.grey) : null,
                      ),
                      Positioned(
                        bottom: 0, right: 0,
                        child: Container(
                          padding: const EdgeInsets.all(8),
                          decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle, boxShadow: [BoxShadow(color: Colors.black12, blurRadius: 4)]),
                          child: const Icon(Icons.edit, size: 20, color: AppTheme.ink),
                        ),
                      )
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      flex: 3,
                      child: TextField(
                        controller: nameController,
                        style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
                        decoration: const InputDecoration(
                          border: InputBorder.none,
                          hintText: 'Item Name',
                          contentPadding: EdgeInsets.zero,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      flex: 1,
                      child: TextField(
                        controller: priceController,
                        style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppTheme.primary),
                        textAlign: TextAlign.right,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(
                          border: InputBorder.none,
                          hintText: 'Price',
                          prefixText: '\$',
                          prefixStyle: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppTheme.primary),
                          contentPadding: EdgeInsets.zero,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 32),
                const Text('Availability', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 8),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Always Available'),
                  subtitle: const Text('Item has unlimited stock'),
                  trailing: Switch(
                    value: isUnlimited,
                    activeThumbColor: AppTheme.primary,
                    onChanged: (val) {
                      setState(() => isUnlimited = val);
                    },
                  ),
                ),
                const SizedBox(height: 16),
                const Text('Linked Media', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                const SizedBox(height: 8),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.link, color: AppTheme.secondaryText),
                  title: const Text('tiktok.com/@gebetalink/special-burger'),
                  trailing: const Icon(Icons.close, color: Colors.red),
                ),
                const Spacer(),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () {
                    // In a real app we'd dispatch updateItem to MenuProvider here
                    // e.g. provider.updateItem(item.id, nameController.text, ...)
                    Navigator.pop(context);
                  },
                  child: const Text('Save Changes', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                )
              ],
            ),
          );
        },
      ),
    );
  }
}
