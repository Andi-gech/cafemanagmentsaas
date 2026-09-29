class RestaurantTable {
  final String id;
  final String roomId;
  final int number;
  final String permanentId; // {room_code}-{table_number}

  RestaurantTable({
    required this.id,
    required this.roomId,
    required this.number,
    required this.permanentId,
  });
}
