import 'package:flutter/material.dart';

import '../../app/theme/app_tokens.dart';
import '../../app/theme/neo.dart';

/// Scrollable, width-constrained column for forms and settings pages.
///
/// Handles SafeArea, keyboard (scrolls, dismisses on drag), the shell's
/// bottom inset and a max width on tablets so every form lines up the same.
class AppFormBody extends StatelessWidget {
  const AppFormBody({
    super.key,
    required this.children,
    this.maxWidth = AppSizes.formMaxWidth,
    this.padding = AppSpacing.pagePadding,
    this.controller,
  });

  final List<Widget> children;
  final double maxWidth;
  final EdgeInsets padding;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    return SafeArea(
      top: false,
      bottom: false,
      child: SingleChildScrollView(
        controller: controller,
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: padding + EdgeInsets.only(bottom: bottomInset),
        child: Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: maxWidth),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: children,
            ),
          ),
        ),
      ),
    );
  }
}

/// Sticky footer for a screen's main action(s): hairline top border,
/// page padding and SafeArea. Use as `Scaffold.bottomNavigationBar`.
class AppBottomActionBar extends StatelessWidget {
  const AppBottomActionBar({super.key, required this.child, this.maxWidth = AppSizes.formMaxWidth});

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    // Hide while the keyboard is up so the form keeps its space; the form's
    // own submit action (keyboard "done") still works.
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Theme.of(context).appBarTheme.backgroundColor ?? scheme.surface,
        border: Border(top: BorderSide(color: scheme.outlineVariant)),
      ),
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: AppSpacing.xs),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.page, AppSpacing.sm, AppSpacing.page, AppSpacing.xs),
          child: Center(
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: maxWidth),
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}

/// Title + optional subtitle at the top of a page's content.
class PageHeader extends StatelessWidget {
  const PageHeader({super.key, required this.title, this.subtitle, this.trailing});

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.md),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: theme.textTheme.headlineSmall),
                if (subtitle != null) ...[
                  const SizedBox(height: AppSpacing.xxs),
                  Text(
                    subtitle!,
                    style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ],
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

/// Small uppercase caption above a group of fields inside a form.
class FormSectionTitle extends StatelessWidget {
  const FormSectionTitle(this.text, {super.key, this.description});

  final String text;
  final String? description;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(text, style: theme.textTheme.titleMedium),
          if (description != null) ...[const SizedBox(height: 2), Text(description!, style: theme.textTheme.bodySmall)],
        ],
      ),
    );
  }
}

/// A card holding a group of list tiles separated by hairlines — the
/// classic settings-list look.
class AppListGroup extends StatelessWidget {
  const AppListGroup({super.key, required this.children, this.title});

  final List<Widget> children;
  final String? title;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final items = <Widget>[];
    for (var i = 0; i < children.length; i++) {
      if (i > 0) items.add(const Divider(height: 1, indent: AppSpacing.md, endIndent: AppSpacing.md));
      items.add(children[i]);
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (title != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.xxs, 0, 0, AppSpacing.xs),
            child: Text(
              title!.toUpperCase(),
              style: theme.textTheme.labelSmall?.copyWith(letterSpacing: 0.8, fontWeight: FontWeight.w600),
            ),
          ),
        NeoCard(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.xxs),
          child: Column(mainAxisSize: MainAxisSize.min, children: items),
        ),
      ],
    );
  }
}
