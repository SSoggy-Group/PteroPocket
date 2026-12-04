import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

/// Deep blue-slate surfaces, off-white ink, sky accent. Console output stays
/// monospace, like the panel's xterm.
class Palette {
  const Palette._();

  /// Expo PteroPocket direction: deep blue-black, cool slate surfaces,
  /// sky accent. No warm/brown cast.
  static const bg = Color(0xFF0B0F19);
  static const surface = Color(0xFF121821);
  static const card = Color(0xFF16202D);
  static const cardHigh = Color(0xFF1E2938);

  static const border = Color(0xFF253140);
  static const borderStrong = Color(0xFF35465A);

  static const text = Color(0xFFF8FAFC);
  static const textDim = Color(0xFF94A3B8);
  static const textMuted = Color(0xFF64748B);

  static const accent = Color(0xFF38BDF8);
  static const accentSoft = Color(0x2638BDF8);
  static const accentBorder = Color(0x6638BDF8);

  static const green = Color(0xFF34D399);
  static const violet = Color(0xFFA78BFA);
  static const orange = Color(0xFFFBBF24);
  static const rose = Color(0xFFF87171);

  static const online = green;
  static const warn = orange;
  static const danger = rose;

  /// The console is deeper than the app canvas.
  static const consoleBg = Color(0xFF05070D);
  static const consoleText = Color(0xFFE2E8F0);

  /// Text/icons drawn on top of [accent].
  static const onAccent = Color(0xFF06121D);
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
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: {
        TargetPlatform.android: FadeForwardsPageTransitionsBuilder(),
        TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
      },
    ),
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
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.transparent,
      indicatorColor: Palette.accentSoft,
      elevation: 0,
      height: 68,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      labelTextStyle: WidgetStateProperty.resolveWith(
        (states) => TextStyle(
          fontFamily: kSans,
          fontSize: 10.5,
          fontWeight: FontWeight.w600,
          color: states.contains(WidgetState.selected)
              ? Palette.accent
              : Palette.textMuted,
        ),
      ),
      iconTheme: WidgetStateProperty.resolveWith(
        (states) => IconThemeData(
          size: 21,
          color: states.contains(WidgetState.selected)
              ? Palette.accent
              : Palette.textMuted,
        ),
      ),
    ),
    tooltipTheme: const TooltipThemeData(
      decoration: BoxDecoration(
        color: Palette.cardHigh,
        borderRadius: BorderRadius.all(Radius.circular(8)),
      ),
      textStyle: T.small,
    ),
  );
}
