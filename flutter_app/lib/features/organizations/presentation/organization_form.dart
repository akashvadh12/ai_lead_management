import 'package:flutter/material.dart';

import '../../../core/utils/validators.dart';

/// Controllers + fields shared by the create and settings screens.
class OrganizationFormControllers {
  OrganizationFormControllers({
    String name = '',
    String industry = '',
    String website = '',
    String phone = '',
    String address = '',
    String description = '',
  }) : name = TextEditingController(text: name),
       industry = TextEditingController(text: industry),
       website = TextEditingController(text: website),
       phone = TextEditingController(text: phone),
       address = TextEditingController(text: address),
       description = TextEditingController(text: description);

  final TextEditingController name;
  final TextEditingController industry;
  final TextEditingController website;
  final TextEditingController phone;
  final TextEditingController address;
  final TextEditingController description;

  void dispose() {
    for (final c in [name, industry, website, phone, address, description]) {
      c.dispose();
    }
  }
}

class OrganizationFormFields extends StatelessWidget {
  const OrganizationFormFields({
    super.key,
    required this.controllers,
    this.enabled = true,
  });

  final OrganizationFormControllers controllers;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    const gap = SizedBox(height: 16);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextFormField(
          controller: controllers.name,
          enabled: enabled,
          textCapitalization: TextCapitalization.words,
          decoration: const InputDecoration(
            labelText: 'Organization name *',
            prefixIcon: Icon(Icons.apartment, size: 20),
          ),
          validator: (v) =>
              Validators.required(v, field: 'Organization name') ??
              Validators.maxLength(v, 100),
        ),
        gap,
        TextFormField(
          controller: controllers.industry,
          enabled: enabled,
          decoration: const InputDecoration(
            labelText: 'Industry',
            prefixIcon: Icon(Icons.category_outlined, size: 20),
          ),
          validator: (v) => Validators.maxLength(v, 100),
        ),
        gap,
        TextFormField(
          controller: controllers.website,
          enabled: enabled,
          keyboardType: TextInputType.url,
          decoration: const InputDecoration(
            labelText: 'Website',
            prefixIcon: Icon(Icons.language, size: 20),
          ),
          validator: (v) => Validators.maxLength(v, 200),
        ),
        gap,
        TextFormField(
          controller: controllers.phone,
          enabled: enabled,
          keyboardType: TextInputType.phone,
          decoration: const InputDecoration(
            labelText: 'Phone',
            prefixIcon: Icon(Icons.phone_outlined, size: 20),
          ),
          validator: Validators.phone,
        ),
        gap,
        TextFormField(
          controller: controllers.address,
          enabled: enabled,
          maxLines: 2,
          decoration: const InputDecoration(
            labelText: 'Address',
            prefixIcon: Icon(Icons.place_outlined, size: 20),
          ),
          validator: (v) => Validators.maxLength(v, 300),
        ),
        gap,
        TextFormField(
          controller: controllers.description,
          enabled: enabled,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: 'About the company',
            alignLabelWithHint: true,
          ),
          validator: (v) => Validators.maxLength(v, 1000),
        ),
      ],
    );
  }
}
