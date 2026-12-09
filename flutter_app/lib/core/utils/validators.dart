/// Form field validators shared across screens.
class Validators {
  const Validators._();

  static final _email = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
  static final _phone = RegExp(r'^\+?[0-9 ()-]{6,20}$');

  static String? required(String? value, {String field = 'This field'}) =>
      (value == null || value.trim().isEmpty) ? '$field is required' : null;

  static String? email(String? value, {bool optional = false}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return optional ? null : 'Email is required';
    return _email.hasMatch(v) ? null : 'Enter a valid email address';
  }

  static String? phone(String? value, {bool optional = true}) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return optional ? null : 'Phone number is required';
    return _phone.hasMatch(v) ? null : 'Enter a valid phone number';
  }

  static String? password(String? value) {
    final v = value ?? '';
    if (v.isEmpty) return 'Password is required';
    if (v.length < 8) return 'Use at least 8 characters';
    return null;
  }

  static String? maxLength(String? value, int max) =>
      (value != null && value.length > max) ? 'Maximum $max characters' : null;

  static String? budget(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return null;
    final parsed = num.tryParse(v.replaceAll(',', ''));
    if (parsed == null || parsed < 0) return 'Enter a valid amount';
    return null;
  }
}
