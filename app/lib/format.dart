// Small formatting helpers shared by every screen.

String formatBytes(num bytes, {int decimals = 1}) {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  var value = bytes.toDouble();
  var unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  final digits = (unit == 0 || value >= 100) ? 0 : decimals;
  return '${value.toStringAsFixed(digits)} ${units[unit]}';
}

String formatMiB(num megabytes) => formatBytes(megabytes * 1024 * 1024);

String formatUptime(int milliseconds) {
  if (milliseconds <= 0) return '—';
  final d = Duration(milliseconds: milliseconds);
  if (d.inDays > 0) return '${d.inDays}d ${d.inHours % 24}h';
  if (d.inHours > 0) return '${d.inHours}h ${d.inMinutes % 60}m';
  if (d.inMinutes > 0) return '${d.inMinutes}m ${d.inSeconds % 60}s';
  return '${d.inSeconds}s';
}

String formatPercent(num value) {
  if (value >= 100) return value.toStringAsFixed(0);
  return value.toStringAsFixed(1);
}

String formatRelative(DateTime? time) {
  if (time == null) return '—';
  final diff = DateTime.now().difference(time);
  if (diff.inSeconds < 45) return 'just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
  return formatDate(time);
}

/// For future timestamps such as a schedule's next run.
String formatUntil(DateTime? time) {
  if (time == null) return '—';
  final diff = time.difference(DateTime.now());
  if (diff.isNegative || diff.inSeconds < 30) return 'now';
  if (diff.inSeconds < 60) return 'in ${diff.inSeconds}s';
  if (diff.inMinutes < 60) return 'in ${diff.inMinutes}m';
  if (diff.inHours < 24) return 'in ${diff.inHours}h ${diff.inMinutes % 60}m';
  if (diff.inDays < 7) return 'in ${diff.inDays}d';
  return formatDate(time);
}

String formatDate(DateTime? time) {
  if (time == null) return '—';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return '${time.day} ${months[time.month - 1]} ${time.year}';
}

String formatClock(DateTime time) {
  final h = time.hour.toString().padLeft(2, '0');
  final m = time.minute.toString().padLeft(2, '0');
  final s = time.second.toString().padLeft(2, '0');
  return '$h:$m:$s';
}

String capitalize(String value) {
  if (value.isEmpty) return value;
  return value[0].toUpperCase() + value.substring(1);
}

/// Joins a directory and a child name into a clean POSIX path.
String joinPath(String directory, String name) {
  final base = directory.endsWith('/') && directory.length > 1
      ? directory.substring(0, directory.length - 1)
      : directory;
  if (base == '/' || base.isEmpty) return '/$name';
  return '$base/$name';
}

String parentPath(String directory) {
  if (directory == '/' || directory.isEmpty) return '/';
  final trimmed = directory.endsWith('/')
      ? directory.substring(0, directory.length - 1)
      : directory;
  final index = trimmed.lastIndexOf('/');
  if (index <= 0) return '/';
  return trimmed.substring(0, index);
}

List<String> pathSegments(String path) {
  return path.split('/').where((segment) => segment.isNotEmpty).toList();
}
