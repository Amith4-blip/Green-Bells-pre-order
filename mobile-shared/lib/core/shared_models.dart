class ApiConfig {
  // Override at build/run time with:
  // flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000/api/v1',
  );
}

class GbUser {
  final String id;
  final String role;
  final String name;
  final String? phone;

  const GbUser({required this.id, required this.role, required this.name, this.phone});

  factory GbUser.fromJson(Map<String, dynamic> json) => GbUser(
        id: json['id'] as String,
        role: json['role'] as String,
        name: json['name'] as String? ?? 'User',
        phone: json['phone'] as String?,
      );

  Map<String, dynamic> toJson() => {'id': id, 'role': role, 'name': name, 'phone': phone};
}
