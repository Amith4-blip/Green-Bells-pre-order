import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/shared_models.dart';
import '../../core/theme.dart';

class PhoneOtpAuthScreen extends StatefulWidget {
  final ApiClient api;
  final String role; // 'CUSTOMER' or 'DELIVERY_PARTNER'
  final String title;
  final String subtitle;
  final VoidCallback onAuthenticated;

  const PhoneOtpAuthScreen({
    super.key,
    required this.api,
    required this.role,
    required this.title,
    required this.subtitle,
    required this.onAuthenticated,
  });

  @override
  State<PhoneOtpAuthScreen> createState() => _PhoneOtpAuthScreenState();
}

class _PhoneOtpAuthScreenState extends State<PhoneOtpAuthScreen> {
  final _phoneCtrl = TextEditingController(text: '+91');
  final _nameCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  bool _otpSent = false;
  bool _loading = false;
  String? _devOtp;
  String? _error;

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _nameCtrl.dispose();
    _otpCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendOtp() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.api.post('/auth/otp', {
        'phone': _phoneCtrl.text.trim(),
        'role': widget.role,
      }) as Map<String, dynamic>;
      setState(() {
        _otpSent = true;
        _devOtp = res['devOtp'] as String?;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _verifyOtp() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.api.post('/auth/verify', {
        'phone': _phoneCtrl.text.trim(),
        'role': widget.role,
        'otp': _otpCtrl.text.trim(),
        if (widget.role == 'CUSTOMER' && _nameCtrl.text.trim().isNotEmpty)
          'name': _nameCtrl.text.trim(),
      }) as Map<String, dynamic>;
      final token = res['accessToken'] as String;
      final user = GbUser.fromJson(res['user'] as Map<String, dynamic>);
      await widget.api.saveSession(token, user);
      widget.onAuthenticated();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  width: 68,
                  height: 68,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: GreenBellsTheme.mint,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: const Icon(Icons.eco_rounded, size: 38, color: GreenBellsTheme.forest),
                ),
                const SizedBox(height: 18),
                Text(
                  widget.title,
                  style: const TextStyle(
                    fontSize: 26,
                    fontWeight: FontWeight.w800,
                    color: GreenBellsTheme.forest,
                  ),
                ),
                const SizedBox(height: 6),
                Text(widget.subtitle, style: const TextStyle(color: Colors.black54)),
                const SizedBox(height: 24),
                if (_error != null)
                  Container(
                    padding: const EdgeInsets.all(12),
                    margin: const EdgeInsets.only(bottom: 14),
                    decoration: BoxDecoration(
                      color: Colors.red.shade50,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.red.shade200),
                    ),
                    child: Text(_error!, style: TextStyle(color: Colors.red.shade900, fontSize: 13)),
                  ),
                if (!_otpSent) ...[
                  if (widget.role == 'CUSTOMER') ...[
                    TextField(
                      controller: _nameCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Your Name (optional for returning users)',
                        prefixIcon: Icon(Icons.person_outline),
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  TextField(
                    controller: _phoneCtrl,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(
                      labelText: 'Mobile Number (E.164)',
                      hintText: '+919876543210',
                      prefixIcon: Icon(Icons.phone_outlined),
                    ),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _loading ? null : _sendOtp,
                    child: Text(_loading ? 'Sending OTP…' : 'Get OTP'),
                  ),
                ] else ...[
                  if (_devOtp != null)
                    Container(
                      padding: const EdgeInsets.all(10),
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: Colors.amber.shade50,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: Colors.amber.shade300),
                      ),
                      child: Text(
                        'Dev Mode OTP: $_devOtp',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  TextField(
                    controller: _otpCtrl,
                    keyboardType: TextInputType.number,
                    maxLength: 6,
                    decoration: const InputDecoration(
                      labelText: 'Enter 6-digit OTP',
                      prefixIcon: Icon(Icons.lock_outline),
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _loading ? null : _verifyOtp,
                    child: Text(_loading ? 'Verifying…' : 'Verify & Continue'),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _otpSent = false),
                    child: const Text('Change mobile number'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
