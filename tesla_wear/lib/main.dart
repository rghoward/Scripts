import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:async';
import 'dart:convert';
import 'package:app_links/app_links.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';

const _backendUri = 'https://tesla-wear-api-898684921889.us-east4.run.app';
const _sessionStorage = FlutterSecureStorage();
const _fleetChannel = MethodChannel('tesla_wear/fleet');

void main() => runApp(const TeslaWearCompanion());

class VehicleSummary {
  const VehicleSummary({
    required this.vin,
    required this.name,
    required this.detail,
    required this.icon,
    this.accent = const Color(0xFFDDE5EF),
  });

  final String vin;
  final String name;
  final String detail;
  final IconData icon;
  final Color accent;
}

class TeslaWearCompanion extends StatelessWidget {
  const TeslaWearCompanion({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Tesla Wear',
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF05080C),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF36E99B),
          surface: Color(0xFF171C23),
        ),
        useMaterial3: true,
      ),
      home: const CompanionHomePage(),
    );
  }
}

class CompanionHomePage extends StatefulWidget {
  const CompanionHomePage({super.key});

  @override
  State<CompanionHomePage> createState() => _CompanionHomePageState();
}

class _CompanionHomePageState extends State<CompanionHomePage> {
  List<VehicleSummary>? _fleet;
  String? _fleetError;

  @override
  void initState() {
    super.initState();
    _loadFleet();
  }

  Future<void> _loadFleet() async {
    final token = await _sessionStorage.read(key: 'app_token');
    if (token == null) return;
    try {
      final response = await http.get(
        Uri.parse('$_backendUri/v1/vehicles'),
        headers: {'authorization': 'Bearer $token'},
      );
      if (response.statusCode != 200) throw Exception('Fleet request failed');
      final vehicles =
          (jsonDecode(response.body) as Map<String, dynamic>)['vehicles']
              as List<dynamic>;
      await _applyFleet(vehicles);
    } catch (_) {
      if (mounted) {
        setState(
          () => _fleetError =
              'Could not load your fleet yet. Pull to refresh or reconnect Tesla.',
        );
      }
    }
  }

  Future<void> _refreshStatus() async {
    final token = await _sessionStorage.read(key: 'app_token');
    if (token == null) return;
    try {
      final response = await http.post(
        Uri.parse('$_backendUri/v1/vehicles/refresh-status'),
        headers: {'authorization': 'Bearer $token'},
      );
      if (response.statusCode != 200) throw Exception('Status refresh failed');
      final vehicles =
          (jsonDecode(response.body) as Map<String, dynamic>)['vehicles']
              as List<dynamic>;
      await _applyFleet(vehicles);
    } catch (_) {
      if (mounted) {
        setState(
          () => _fleetError =
              'Could not refresh live status. Your last saved vehicle state is still on the watch.',
        );
      }
    }
  }

  Future<void> _applyFleet(List<dynamic> vehicles) async {
    var primaryVin = await _sessionStorage.read(key: 'primary_vehicle_vin');
    if (primaryVin == null && vehicles.isNotEmpty) {
      primaryVin = (vehicles.first as Map<String, dynamic>)['vin']?.toString();
      if (primaryVin != null) {
        await _sessionStorage.write(key: 'primary_vehicle_vin', value: primaryVin);
      }
    }
    if (!mounted) return;
    setState(() {
      _fleet = vehicles.map((item) {
        final vehicle = item as Map<String, dynamic>;
        final status =
            (vehicle['status'] as Map?)?.cast<String, dynamic>() ?? {};
        final state = vehicle['state']?.toString() ?? 'unknown';
        final battery = status['batteryPercent'] as num?;
        final range = status['estimatedRange'] as num?;
        final charging = status['charging'] == true;
        final stateLabel = charging
            ? 'Charging'
            : '${state[0].toUpperCase()}${state.substring(1)}';
        final detail = battery == null
            ? 'Tesla · $stateLabel'
            : '${battery.round()}% · ${range?.round() ?? '—'} mi · $stateLabel';
        return VehicleSummary(
          vin: vehicle['vin']?.toString() ?? '',
          name:
              vehicle['display_name']?.toString() ??
              vehicle['vin']?.toString() ??
              'Tesla',
          detail: detail,
          icon: charging
              ? Icons.bolt_rounded
              : Icons.directions_car_filled_outlined,
          accent: charging || state == 'online'
              ? const Color(0xFF36E99B)
              : const Color(0xFFDDE5EF),
        );
      }).toList();
      _fleetError = null;
    });
    final watchSession = await _watchSession();
    final syncPayload = <String, String>{'fleetJson': jsonEncode(vehicles)};
    if (watchSession != null) syncPayload['watchSession'] = watchSession;
    if (primaryVin != null) syncPayload['primaryVin'] = primaryVin;
    await _fleetChannel.invokeMethod<void>('syncFleet', syncPayload);
  }

  Future<String?> _watchSession() async {
    final existing = await _sessionStorage.read(key: 'watch_session');
    if (existing != null) return existing;
    final appToken = await _sessionStorage.read(key: 'app_token');
    if (appToken == null) return null;
    final response = await http.post(
      Uri.parse('$_backendUri/v1/watch/session'),
      headers: {'authorization': 'Bearer $appToken'},
    );
    if (response.statusCode != 201) return null;
    final session =
        (jsonDecode(response.body) as Map<String, dynamic>)['watchToken']
            as String?;
    if (session != null) {
      await _sessionStorage.write(key: 'watch_session', value: session);
    }
    return session;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('Tesla Wear'),
        actions: [
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: 'Settings',
            onPressed: () {},
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const Text(
            'Companion setup',
            style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          const Text(
            'Connect your Tesla here. The watch will receive a cached, read-only view of every vehicle your account authorizes.',
            style: TextStyle(color: Color(0xFFABB6C2), height: 1.4),
          ),
          const SizedBox(height: 24),
          Card(
            child: ListTile(
              leading: const CircleAvatar(
                child: Icon(Icons.account_circle_outlined),
              ),
              title: const Text('Tesla account'),
              subtitle: const Text('Not connected'),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const TeslaConnectionPage(),
                ),
              ),
            ),
          ),
          const SizedBox(height: 20),
          Text(
            _fleet == null
                ? 'Your Tesla fleet'
                : 'Your Tesla fleet (${_fleet!.length})',
            style: TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          if (_fleetError != null)
            Text(_fleetError!, style: const TextStyle(color: Color(0xFFE29A9A)))
          else if (_fleet == null)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_fleet!.isEmpty)
            const Text('No authorized vehicles were returned by Tesla yet.')
          else
            for (final vehicle in _fleet!)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _VehicleCard(vehicle: vehicle),
              ),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const TeslaConnectionPage(),
              ),
            ),
            icon: const Icon(Icons.login_rounded),
            label: const Text('Connect a Tesla account'),
          ),
          const SizedBox(height: 14),
          OutlinedButton.icon(
            onPressed: _loadFleet,
            icon: const Icon(Icons.refresh_rounded),
            label: const Text('Refresh fleet'),
          ),
          const SizedBox(height: 10),
          FilledButton.icon(
            onPressed: _refreshStatus,
            icon: const Icon(Icons.bolt_rounded),
            label: const Text('Refresh live status'),
          ),
          const SizedBox(height: 8),
          const Text(
            'Only online cars are queried. Asleep or offline cars keep their last saved state and are never woken automatically.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Color(0xFF8995A3),
              fontSize: 12,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 28),
          const Text(
            'Planned connection',
            style: TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          const Text(
            'Tesla sign-in happens in a secure browser. The phone stores an app session; the backend keeps Tesla credentials encrypted and syncs only the vehicle state the watch needs.',
            style: TextStyle(color: Color(0xFF8995A3), height: 1.4),
          ),
        ],
      ),
    );
  }
}

class TeslaConnectionPage extends StatefulWidget {
  const TeslaConnectionPage({super.key});

  @override
  State<TeslaConnectionPage> createState() => _TeslaConnectionPageState();
}

class _TeslaConnectionPageState extends State<TeslaConnectionPage> {
  final _appLinks = AppLinks();
  StreamSubscription<Uri>? _links;
  bool _connecting = false;
  bool _connected = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    _links = _appLinks.uriLinkStream.listen(_handleLink);
    _sessionStorage.read(key: 'app_token').then((token) {
      if (token != null && mounted) {
        setState(() => _connected = true);
      }
    });
    _appLinks.getInitialLink().then((link) {
      if (link != null) {
        _handleLink(link);
      }
    });
  }

  Future<void> _handleLink(Uri link) async {
    if (link.scheme != 'teslawear' || link.host != 'oauth') return;
    final token = link.queryParameters['app_token'];
    final connectionId = link.queryParameters['connection_id'];
    if (token == null || connectionId == null) return;
    await _sessionStorage.write(key: 'app_token', value: token);
    await _sessionStorage.write(key: 'connection_id', value: connectionId);
    if (!mounted) return;
    setState(() {
      _connected = true;
      _message = 'Tesla is connected. Your vehicles will sync to the watch.';
    });
  }

  Future<void> _connect() async {
    setState(() {
      _connecting = true;
      _message = null;
    });
    try {
      final response = await http.get(
        Uri.parse('$_backendUri/auth/tesla/start'),
      );
      if (response.statusCode != 200) {
        throw Exception('Unable to start Tesla sign-in');
      }
      final authorizationUrl = Uri.parse(
        (jsonDecode(response.body) as Map<String, dynamic>)['authorizationUrl']
            as String,
      );
      if (!await launchUrl(
        authorizationUrl,
        mode: LaunchMode.externalApplication,
      )) {
        throw Exception('Unable to open Tesla sign-in');
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _message =
              'Could not start Tesla sign-in. Check your connection and try again.',
        );
      }
    } finally {
      if (mounted) {
        setState(() => _connecting = false);
      }
    }
  }

  @override
  void dispose() {
    _links?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Connect Tesla')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Icon(Icons.lock_outline_rounded, size: 48),
          const SizedBox(height: 18),
          const Text(
            'Secure Tesla connection',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 25, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 10),
          const Text(
            'Tesla Wear will open Tesla’s sign-in page. Your Tesla password is never seen by this app.',
            textAlign: TextAlign.center,
            style: TextStyle(color: Color(0xFFABB6C2), height: 1.4),
          ),
          const SizedBox(height: 28),
          const _ConnectionStep(
            number: '1',
            title: 'Sign in with Tesla',
            detail: 'You approve read-only access to your vehicle data.',
          ),
          const _ConnectionStep(
            number: '2',
            title: 'Choose your vehicles',
            detail:
                'Every authorized vehicle appears on the watch; nothing is limited to two cars.',
          ),
          const _ConnectionStep(
            number: '3',
            title: 'Keep the watch up to date',
            detail:
                'The phone shares cached state and only refreshes live data when needed.',
          ),
          const SizedBox(height: 28),
          FilledButton.icon(
            onPressed: _connecting ? null : _connect,
            icon: Icon(
              _connected
                  ? Icons.check_circle_outline_rounded
                  : Icons.open_in_new_rounded,
            ),
            label: Text(
              _connecting
                  ? 'Opening Tesla…'
                  : _connected
                  ? 'Tesla connected · Sign in again'
                  : 'Sign in with Tesla',
            ),
          ),
          const SizedBox(height: 12),
          Text(
            _message ??
                'Your Tesla password is never seen by this app. The phone stores only its app session.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Color(0xFF8995A3),
              fontSize: 13,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }
}

class _ConnectionStep extends StatelessWidget {
  const _ConnectionStep({
    required this.number,
    required this.title,
    required this.detail,
  });

  final String number;
  final String title;
  final String detail;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(radius: 15, child: Text(number)),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 3),
                Text(
                  detail,
                  style: const TextStyle(
                    color: Color(0xFFABB6C2),
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _VehicleCard extends StatelessWidget {
  const _VehicleCard({required this.vehicle});

  final VehicleSummary vehicle;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: vehicle.accent.withValues(alpha: .14),
          foregroundColor: vehicle.accent,
          child: Icon(vehicle.icon),
        ),
        title: Text(
          vehicle.name,
          style: const TextStyle(fontWeight: FontWeight.w600),
        ),
        subtitle: Text(vehicle.detail),
        trailing: const Icon(Icons.chevron_right_rounded),
        onTap: () {},
      ),
    );
  }
}
