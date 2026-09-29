import 'dart:convert';

import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../../widgets/dashboard_app_bar.dart';


class AnalyticsScreen extends StatefulWidget {
  const AnalyticsScreen({super.key});

  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  bool _isLoading = true;
  String? _errorMessage;
  Map<String, dynamic>? _data;

  @override
  void initState() {
    super.initState();
    _fetchAnalytics();
  }

  Future<void> _fetchAnalytics() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('authToken') ?? '';
      final uri = Uri.parse('${const String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:3000/api/legacy')}/api/analytics.php');
      final response = await http.get(
        uri,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body) as Map<String, dynamic>;
        setState(() {
          _data = decoded;
          _isLoading = false;
        });
      } else {
        setState(() {
          _errorMessage =
              'Server error ${response.statusCode}: ${response.reasonPhrase}';
          _isLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load analytics: $e';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_errorMessage != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: Colors.red, size: 48),
            const SizedBox(height: 16),
            Text(
              _errorMessage!,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.red),
            ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: _fetchAnalytics,
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    final data = _data!;
    final totalSales = (data['sales']?['today'] ?? 0).toDouble();
    final tablesServed = data['tables_served']?['today'] ?? 0;
    final avgCheckSize = (data['avg_check_size']?['today'] ?? 0).toDouble();

    final peakHours = (data['peak_hours'] as List<dynamic>? ?? [])
        .map((e) => e as Map<String, dynamic>)
        .toList()
      ..sort((a, b) =>
          (a['hour'] as num).compareTo(b['hour'] as num));

    final salesByCategory =
        (data['sales_by_category'] as List<dynamic>? ?? [])
            .map((e) => e as Map<String, dynamic>)
            .toList();

    return Scaffold(
      appBar: const DashboardAppBar(
        title: 'Analytics Dashboard',
        isTitleCentered: true,
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              Text(
                'Executive Dashboard',
                style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
              ),
              Text(
                'Today vs Yesterday',
                style: TextStyle(color: Colors.grey, fontSize: 16),
              ),
            ],
          ),
          const SizedBox(height: 24),
          Row(
            children: [
              _buildMetricCard(
                'Total Sales',
                '\$${totalSales.toStringAsFixed(2)}',
                '',
                Colors.green,
              ),
              const SizedBox(width: 16),
              _buildMetricCard(
                'Tables Served',
                '$tablesServed',
                '',
                Colors.blue,
              ),
              const SizedBox(width: 16),
              _buildMetricCard(
                'Avg Check Size',
                '\$${avgCheckSize.toStringAsFixed(2)}',
                '',
                Colors.green,
              ),
            ],
          ),
          const SizedBox(height: 24),
          Expanded(
            child: Row(
              children: [
                Expanded(
                  flex: 2,
                  child: _buildPeakHoursChart(peakHours),
                ),
                const SizedBox(width: 16),
                Expanded(
                  flex: 1,
                  child: _buildCategoryPieChart(salesByCategory),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
    );
  }


  Widget _buildMetricCard(
    String title,
    String value,
    String trend,
    Color trendColor,
  ) {
    return Expanded(
      child: Card(
        elevation: 2,
        child: Padding(
          padding:
              const EdgeInsets.symmetric(vertical: 16.0, horizontal: 12.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontSize: 14,
                  color: Colors.grey,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [
                  Text(
                    value,
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const Spacer(),
                  if (trend.isNotEmpty)
                    Text(
                      trend,
                      style: TextStyle(
                        fontSize: 14,
                        color: trendColor,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPeakHoursChart(List<Map<String, dynamic>> peakHours) {
    final spots = peakHours.asMap().entries.map((entry) {
      final i = entry.key;
      final ph = entry.value;
      final y = (ph['order_count'] as num).toDouble();
      return FlSpot(i.toDouble(), y);
    }).toList();

    final chartSpots =
        spots.isEmpty ? [const FlSpot(0, 0)] : spots;

    return Card(
      elevation: 2,
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Peak Hours (Order Count)',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 24),
            Expanded(
              child: LineChart(
                LineChartData(
                  gridData: FlGridData(show: true, drawVerticalLine: false),
                  titlesData: FlTitlesData(
                    leftTitles: AxisTitles(
                      sideTitles:
                          SideTitles(showTitles: true, reservedSize: 40),
                    ),
                    bottomTitles: AxisTitles(
                      sideTitles: SideTitles(
                        showTitles: true,
                        getTitlesWidget: (value, meta) {
                          final idx = value.toInt();
                          if (idx < 0 || idx >= peakHours.length) {
                            return const SizedBox.shrink();
                          }
                          final hour = peakHours[idx]['hour'];
                          return Text(
                            '$hour',
                            style: const TextStyle(fontSize: 10),
                          );
                        },
                      ),
                    ),
                    rightTitles: AxisTitles(
                      sideTitles: SideTitles(showTitles: false),
                    ),
                    topTitles: AxisTitles(
                      sideTitles: SideTitles(showTitles: false),
                    ),
                  ),
                  borderData: FlBorderData(show: false),
                  lineBarsData: [
                    LineChartBarData(
                      spots: chartSpots,
                      isCurved: true,
                      color: Colors.blue,
                      barWidth: 3,
                      dotData: FlDotData(show: false),
                      belowBarData: BarAreaData(
                        show: true,
                        color: Colors.blue.withAlpha(25),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCategoryPieChart(List<Map<String, dynamic>> categories) {
    const palette = [
      Colors.blue,
      Colors.amber,
      Colors.purple,
      Colors.green,
      Colors.red,
      Colors.teal,
      Colors.orange,
      Colors.indigo,
    ];

    final sections = categories.asMap().entries.map((entry) {
      final i = entry.key;
      final cat = entry.value;
      final value = (cat['total'] as num).toDouble();
      final label = cat['category'] as String? ?? '';
      return PieChartSectionData(
        value: value,
        title: label,
        color: palette[i % palette.length],
        radius: 50,
        titleStyle: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.bold,
          color: Colors.white,
        ),
      );
    }).toList();

    return Card(
      elevation: 2,
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Sales by Category',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: sections.isEmpty
                  ? const Center(child: Text('No category data'))
                  : PieChart(
                      PieChartData(
                        sectionsSpace: 2,
                        centerSpaceRadius: 40,
                        sections: sections,
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
