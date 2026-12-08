import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../data/auth_repository.dart';
import '../domain/user_profile.dart';

enum SessionStatus { unknown, signedOut, signedIn }

class SessionState extends Equatable {
  const SessionState({this.status = SessionStatus.unknown, this.user, this.profile, this.emailVerified = false});

  final SessionStatus status;
  final User? user;
  final UserProfile? profile;

  /// Tracked separately because [User] is mutable and reload() updates it in place.
  final bool emailVerified;

  String? get uid => user?.uid;
  String? get email => user?.email;

  String get displayName {
    final name = profile?.name ?? user?.displayName ?? '';
    return name.isNotEmpty ? name : (email ?? '').split('@').first;
  }

  @override
  List<Object?> get props => [status, user?.uid, user?.email, emailVerified, profile?.name, profile?.phone, profile?.lastOrganizationId];
}

/// Firebase Auth session (persisted by the SDK across restarts) plus the
/// signed-in user's profile document.
class SessionCubit extends Cubit<SessionState> {
  SessionCubit(this._repository) : super(const SessionState()) {
    _authSub = _repository.authStateChanges().listen(_onUser, onError: (_) => emit(const SessionState(status: SessionStatus.signedOut)));
  }

  final AuthRepository _repository;
  StreamSubscription<User?>? _authSub;
  StreamSubscription<UserProfile?>? _profileSub;
  String? _profileUid;

  void _onUser(User? user) {
    if (user == null) {
      _profileSub?.cancel();
      _profileSub = null;
      _profileUid = null;
      emit(const SessionState(status: SessionStatus.signedOut));
      return;
    }
    emit(SessionState(
      status: SessionStatus.signedIn,
      user: user,
      profile: user.uid == state.uid ? state.profile : null,
      emailVerified: user.emailVerified,
    ));
    if (_profileUid != user.uid) {
      _profileUid = user.uid;
      _profileSub?.cancel();
      _profileSub = _repository.watchProfile(user.uid).listen(
        (profile) {
          if (state.uid == user.uid) {
            emit(SessionState(status: state.status, user: state.user, profile: profile, emailVerified: state.emailVerified));
          }
        },
        onError: (_) {},
      );
    }
  }

  /// Re-reads verification state after the user clicked the email link.
  Future<bool> refreshVerification() async {
    final verified = await _repository.reloadAndCheckVerified();
    final user = _repository.currentUser;
    if (user != null && verified != state.emailVerified) _onUser(user);
    return verified;
  }

  Future<void> signOut() => _repository.signOut();

  @override
  Future<void> close() async {
    await _authSub?.cancel();
    await _profileSub?.cancel();
    return super.close();
  }
}
