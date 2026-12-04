import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/models.dart';
import 'package:pteropocket/storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _accountsKey = 'pteropocket.accounts.v1';
const _activeAccountKey = 'pteropocket.activeAccount.v1';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    await Store.instance.init();
  });

  test('accounts round-trip through the preferences fallback', () async {
    const accounts = [
      Account(
        id: 'a1',
        label: 'Main panel',
        baseUrl: 'https://panel.example.com',
        apiKey: 'ptlc_one',
      ),
      Account(
        id: 'a2',
        label: 'Backup panel',
        baseUrl: 'https://backup.example.com',
        apiKey: 'ptlc_two',
      ),
    ];

    await Store.instance.saveAccounts(accounts);
    final loaded = await Store.instance.loadAccounts();

    expect(loaded.map((account) => account.id), ['a1', 'a2']);
    expect(loaded.first.label, 'Main panel');
    expect(loaded.first.baseUrl, 'https://panel.example.com');
    expect(loaded.first.apiKey, 'ptlc_one');

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString(_accountsKey), contains('Main panel'));
  });

  test('corrupt or non-list account data is treated as empty', () async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_accountsKey, '{not json');
    expect(await Store.instance.loadAccounts(), isEmpty);

    await prefs.setString(_accountsKey, jsonEncode({'not': 'a list'}));
    expect(await Store.instance.loadAccounts(), isEmpty);
  });

  test('accounts without a URL or key are filtered out', () async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _accountsKey,
      jsonEncode([
        {
          'id': 'good',
          'label': 'Good',
          'baseUrl': 'https://panel.example.com',
          'apiKey': 'ptlc_key',
        },
        {
          'id': 'no-url',
          'label': 'No URL',
          'baseUrl': '',
          'apiKey': 'ptlc_key',
        },
        {
          'id': 'no-key',
          'label': 'No key',
          'baseUrl': 'https://panel.example.com',
          'apiKey': '',
        },
        'not an object',
      ]),
    );

    final loaded = await Store.instance.loadAccounts();
    expect(loaded, hasLength(1));
    expect(loaded.single.id, 'good');
  });

  test('active account is stored and cleared', () async {
    expect(await Store.instance.activeAccountId(), isNull);

    await Store.instance.setActiveAccountId('a1');
    expect(await Store.instance.activeAccountId(), 'a1');

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString(_activeAccountKey), 'a1');

    await Store.instance.setActiveAccountId(null);
    expect(await Store.instance.activeAccountId(), isNull);
    expect(prefs.getString(_activeAccountKey), isNull);
  });

  test('command history survives a round-trip and is capped at 32', () async {
    expect(await Store.instance.commandHistory('server-1'), isEmpty);

    await Store.instance.saveCommandHistory(
      'server-1',
      List<String>.generate(40, (index) => 'command-$index'),
    );

    final history = await Store.instance.commandHistory('server-1');
    expect(history, hasLength(32));
    expect(history.first, 'command-0');
    expect(history.last, 'command-31');
  });

  test('corrupt command history is treated as empty', () async {
    final prefs = await SharedPreferences.getInstance();
    const key = 'pteropocket.history.server-2';
    await prefs.setString(key, '{not json');
    expect(await Store.instance.commandHistory('server-2'), isEmpty);

    await prefs.setString(key, jsonEncode({'not': 'a list'}));
    expect(await Store.instance.commandHistory('server-2'), isEmpty);
  });
}
