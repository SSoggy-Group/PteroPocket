import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/minecraft_status.dart';

void main() {
  test(
    'skips missing, invalid and loopback addresses without networking',
    () async {
      expect(await MinecraftStatus.onlinePlayers(null), isEmpty);
      expect(await MinecraftStatus.onlinePlayers(''), isEmpty);
      expect(await MinecraftStatus.onlinePlayers('0.0.0.0:25565'), isEmpty);
      expect(await MinecraftStatus.onlinePlayers('127.0.0.1:25565'), isEmpty);
      expect(await MinecraftStatus.onlinePlayers('[::]:25565'), isEmpty);
    },
  );
}
