import 'package:flutter/material.dart';

/// Neutral near-black surfaces, off-white ink, one accent the panel lets users
/// switch. Console output stays monospace, like the panel's xterm.
class Palette {
  const Palette._();

  /// Neutral near-black, close to the panel screenshot. No warm/brown cast.
  static const bg = Color(0xFF09090B);
  static const surface = Color(0xFF0F0F11);
  static const card = Color(0xFF151517);
  static const cardHigh = Color(0xFF1C1C1F);

  static const border = Color(0xFF27272B);
  static const borderStrong = Color(0xFF38383E);

  static const text = Color(0xFFF4F1EA);
  static const textDim = Color(0xFFA1A1AA);
  static const textMuted = Color(0xFF6B6B73);

  /// Default panel accent. Green/violet/orange/rose are the panel's other
  /// presets; keep them here so an appearance setting can swap them later.
  static const accent = Color(0xFF52A9FF);
  static const accentSoft = Color(0x1F52A9FF);
  static const accentBorder = Color(0x5252A9FF);

  static const green = Color(0xFF5EE4A0);
  static const violet = Color(0xFFC792EA);
  static const orange = Color(0xFFFFB36B);
  static const rose = Color(0xFFFF99B0);

  static const online = Color(0xFF28C840);
  static const warn = Color(0xFFFEBC2E);
  static const danger = Color(0xFFFF5F57);

  /// The console is pure black in the panel.
  static const consoleBg = Color(0xFF000000);
  static const consoleText = Color(0xFFE4E4E7);

  /// Text/icons drawn on top of [accent].
  static const onAccent = Color(0xFF04121F);
}

const String kSans = 'SchibstedGrotesk';
const String kDisplay = 'Manrope';

/// Flutter resolves `monospace` on Android; Menlo covers iOS.
const String kMono = 'monospace';
const List<String> kMonoFallback = <String>['Menlo', 'Courier New'];

/// Text styles used across the app. Kept explicit so every screen matches.
class T {
  const T._();

  static const display = TextStyle(
    fontFamily: kDisplay,
    fontSize: 27,
    height: 1.15,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.8,
    color: Palette.text,
  );
  static const title = TextStyle(
    fontFamily: kSans,
    fontSize: 19,
    height: 1.2,
    fontWeight: FontWeight.w600,
    letterSpacing: -0.3,
    color: Palette.text,
  );
  static const cardTitle = TextStyle(
    fontFamily: kSans,
    fontSize: 15.5,
    height: 1.25,
    fontWeight: FontWeight.w600,
    letterSpacing: -0.2,
    color: Palette.text,
  );
  static const body = TextStyle(
    fontFamily: kSans,
    fontSize: 14.5,
    height: 1.4,
    fontWeight: FontWeight.w400,
    color: Palette.text,
  );
  static const bodyDim = TextStyle(
    fontFamily: kSans,
    fontSize: 13.5,
    height: 1.4,
    fontWeight: FontWeight.w400,
    color: Palette.textDim,
  );
  static const small = TextStyle(
    fontFamily: kSans,
    fontSize: 12,
    height: 1.3,
    fontWeight: FontWeight.w500,
    color: Palette.textDim,
  );
  static const tiny = TextStyle(
    fontFamily: kSans,
    fontSize: 11,
    height: 1.2,
    fontWeight: FontWeight.w600,
    letterSpacing: 0.4,
    color: Palette.textMuted,
  );
  static const mono = TextStyle(
    fontFamily: kMono,
    fontFamilyFallback: kMonoFallback,
    fontSize: 12,
    height: 1.45,
    color: Palette.textDim,
  );
  static const console = TextStyle(
    fontFamily: kMono,
    fontFamilyFallback: kMonoFallback,
    fontSize: 11.5,
    height: 1.45,
    color: Palette.consoleText,
  );

  /// Large metric numbers (CPU %, memory).
  static const metric = TextStyle(
    fontFamily: kDisplay,
    fontSize: 22,
    height: 1.1,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.5,
    color: Palette.text,
  );
}

ThemeData buildTheme() {
  const scheme = ColorScheme.dark(
    primary: Palette.accent,
    onPrimary: Color(0xFF04121F),
    primaryContainer: Palette.accentSoft,
    secondary: Palette.green,
    onSecondary: Color(0xFF04120C),
    surface: Palette.surface,
    onSurface: Palette.text,
    surfaceContainerHighest: Palette.cardHigh,
    outline: Palette.border,
    error: Palette.danger,
    onError: Colors.white,
  );

  final base = ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    fontFamily: kSans,
  );

  return base.copyWith(
    colorScheme: scheme,
    scaffoldBackgroundColor: Palette.bg,
    canvasColor: Palette.bg,
    dividerColor: Palette.border,
    splashFactory: InkRipple.splashFactory,
    highlightColor: Colors.transparent,
    splashColor: Palette.accentSoft,
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: Palette.accent,
      selectionColor: Palette.accentSoft,
      selectionHandleColor: Palette.accent,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Palette.bg,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: T.title,
      iconTheme: IconThemeData(color: Palette.text, size: 22),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Palette.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
    ),
    dialogTheme: const DialogThemeData(
      backgroundColor: Palette.cardHigh,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: T.cardTitle,
      contentTextStyle: T.bodyDim,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(20)),
      ),
    ),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: Palette.cardHigh,
      contentTextStyle: TextStyle(
        fontFamily: kSans,
        fontSize: 13.5,
        color: Palette.text,
      ),
      behavior: SnackBarBehavior.floating,
      elevation: 0,
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: Palette.accent,
      linearTrackColor: Palette.border,
      circularTrackColor: Colors.transparent,
    ),
    iconTheme: const IconThemeData(color: Palette.textDim, size: 20),
    tooltipTheme: const TooltipThemeData(
      decoration: BoxDecoration(
        color: Palette.cardHigh,
        borderRadius: BorderRadius.all(Radius.circular(8)),
      ),
      textStyle: T.small,
    ),
  );
}
