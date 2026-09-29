import os

# Fix analytics_screen.dart
path = 'lib/screens/analytics/analytics_screen.dart'
with open(path, 'r') as f:
    content = f.read()
content = content.replace('Uri.parse(\'$_baseUrl/api/analytics.php\')', 'Uri.parse(f"{_baseUrl}/api/analytics.php")'.replace('f"{_baseUrl}"', "'$_baseUrl'"))
with open(path, 'w') as f:
    f.write(content)

# Fix login_screen.dart
path = 'lib/screens/login_screen.dart'
with open(path, 'r') as f:
    content = f.read()
content = content.replace('\$baseUrl/api/auth.php', '$_baseUrl/api/auth.php'.replace('_', ''))
with open(path, 'w') as f:
    f.write(content)

# Fix reviews_screen.dart
path = 'lib/screens/reviews/reviews_screen.dart'
with open(path, 'r') as f:
    content = f.read()
content = "import 'package:intl/intl.dart';\n" + content
content = content.replace("Bearer $_token", "Bearer ${await _getToken()}")

# We need to add _getToken method in reviews_screen.dart
token_method = """
  Future<String> _getToken() async {
    final p = await SharedPreferences.getInstance();
    return p.getString('authToken') ?? '';
  }
"""
content = content.replace('  Future<void> _fetchReviews() async {', token_method + '\n  Future<void> _fetchReviews() async {')

with open(path, 'w') as f:
    f.write(content)
