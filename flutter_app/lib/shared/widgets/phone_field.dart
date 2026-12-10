import 'package:country_code_picker/country_code_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/utils/validators.dart';

/// Phone input with country dial-code picker (default India / +91).
/// Saves as E.164-ish `+{dial}{national}` via [onChangedFull].
class PhoneField extends StatefulWidget {
  const PhoneField({
    super.key,
    required this.controller,
    this.label = 'Phone',
    this.helperText,
    this.initialFullNumber = '',
    this.onChangedFull,
  });

  final TextEditingController controller;
  final String label;
  final String? helperText;
  final String initialFullNumber;
  final ValueChanged<String>? onChangedFull;

  @override
  State<PhoneField> createState() => _PhoneFieldState();
}

class _PhoneFieldState extends State<PhoneField> {
  late CountryCode _code = CountryCode.fromCountryCode('IN');

  @override
  void initState() {
    super.initState();
    _hydrate(widget.initialFullNumber);
    WidgetsBinding.instance.addPostFrameCallback((_) => _emit());
  }

  void _hydrate(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return;
    final digits = trimmed.replaceAll(RegExp(r'[^\d+]'), '');
    if (digits.startsWith('+')) {
      for (var len = 4; len >= 1; len--) {
        if (digits.length <= len) continue;
        final tryDial = digits.substring(0, len + 1); // includes +
        final c = CountryCode.tryFromDialCode(tryDial);
        if (c != null) {
          _code = c;
          widget.controller.text = digits.substring(tryDial.length);
          return;
        }
      }
    }
    // Local number → keep India default, strip leading 0.
    widget.controller.text = digits.replaceFirst(RegExp(r'^0+'), '');
  }

  bool get _isIndia => _code.code == 'IN' || _code.dialCode == '+91';

  String get _full {
    final national = widget.controller.text.trim().replaceAll(RegExp(r'\D'), '');
    if (national.isEmpty) return '';
    final dial = (_code.dialCode ?? '+91').replaceAll(' ', '');
    return '$dial$national';
  }

  void _emit() => widget.onChangedFull?.call(_full);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return TextFormField(
      controller: widget.controller,
      keyboardType: TextInputType.phone,
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(_isIndia ? 10 : 15),
      ],
      decoration: InputDecoration(
        labelText: widget.label,
        helperText: widget.helperText ?? (_isIndia ? '10-digit Indian number (+91)' : 'Country code ${_code.dialCode ?? ''}'),
        prefixIcon: CountryCodePicker(
          onChanged: (c) {
            setState(() => _code = c);
            if (_isIndia && widget.controller.text.length > 10) {
              widget.controller.text = widget.controller.text.substring(0, 10);
            }
            _emit();
          },
          onInit: (c) {
            if (c != null) _code = c;
          },
          initialSelection: _code.code ?? 'IN',
          favorite: const ['IN', '+91', 'US', 'GB', 'AE'],
          showCountryOnly: false,
          showOnlyCountryWhenClosed: false,
          alignLeft: false,
          padding: EdgeInsets.zero,
          textStyle: theme.textTheme.bodyMedium,
          flagWidth: 22,
        ),
      ),
      validator: (v) {
        final national = v?.trim() ?? '';
        if (national.isEmpty) return null;
        if (_isIndia && national.length != 10) {
          return 'Enter a 10-digit Indian phone number';
        }
        return Validators.phone(_full);
      },
      onChanged: (_) => _emit(),
    );
  }
}
