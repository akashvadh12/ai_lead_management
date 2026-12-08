# firebase-tools >= 14 requires Java 21+ for the Firestore emulator.
# If the default java is older, look for a JDK 21+ in common places.
java_major() { "$1" -version 2>&1 | awk -F'"' '/version/ {split($2,v,"."); print v[1]}'; }
if ! command -v java >/dev/null || [[ "$(java_major java)" -lt 21 ]]; then
  for candidate in "${JAVA21_HOME:-}" "$HOME"/.local/share/lead-intel-tools/jdk-21* /usr/lib/jvm/java-2[1-9]* /usr/lib/jvm/temurin-2[1-9]*; do
    if [[ -n "$candidate" && -x "$candidate/bin/java" ]]; then
      export JAVA_HOME="$candidate"
      export PATH="$JAVA_HOME/bin:$PATH"
      break
    fi
  done
fi
if [[ "$(java_major java)" -lt 21 ]]; then
  echo "Java 21+ is required by the Firebase emulators. Install a JDK 21 (e.g. sudo apt install openjdk-21-jdk) or set JAVA21_HOME." >&2
  exit 1
fi
