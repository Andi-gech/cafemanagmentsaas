class MenuItem {
  final String id;
  final String categoryId;
  final String name;
  final String description;
  final double price;
  final String? imageUrl;
  final bool isAvailable;
  
  final String? speed;
  final String? portion;
  final int? stockQuantity;
  final bool isUnlimitedStock;

  MenuItem({
    required this.id,
    required this.categoryId,
    required this.name,
    required this.description,
    required this.price,
    this.imageUrl,
    this.isAvailable = true,
    this.speed,
    this.portion,
    this.stockQuantity,
    this.isUnlimitedStock = true,
  });

  factory MenuItem.fromJson(Map<String, dynamic> json) {
    return MenuItem(
      id: json['id'],
      categoryId: json['categoryId'],
      name: json['name'],
      description: json['description'] ?? '',
      price: (json['price'] as num).toDouble(),
      imageUrl: json['imageUrl'],
      isAvailable: json['isAvailable'] ?? true,
      speed: json['speed'],
      portion: json['portion'],
      stockQuantity: json['stockQuantity'],
      isUnlimitedStock: json['isUnlimitedStock'] ?? true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'categoryId': categoryId,
      'name': name,
      'description': description,
      'price': price,
      'imageUrl': imageUrl,
      'isAvailable': isAvailable,
      'speed': speed,
      'portion': portion,
      'stockQuantity': stockQuantity,
      'isUnlimitedStock': isUnlimitedStock,
    };
  }
}
