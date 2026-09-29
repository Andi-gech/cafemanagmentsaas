enum StaffRole {
  owner,
  manager,
  waiter,
  chef
}

class StaffMember {
  final String id;
  final String name;
  final StaffRole role;
  final String pin;

  StaffMember({
    required this.id,
    required this.name,
    required this.role,
    required this.pin,
  });

  String get roleString {
    switch (role) {
      case StaffRole.owner: return 'Owner';
      case StaffRole.manager: return 'Manager';
      case StaffRole.waiter: return 'Waiter';
      case StaffRole.chef: return 'Chef';
    }
  }
}
