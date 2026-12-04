import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/api.dart';
import 'package:pteropocket/app_state.dart';
import 'package:pteropocket/models.dart';

const _account = Account(
  id: 'test',
  label: 'Test panel',
  baseUrl: 'https://panel.example.com',
  apiKey: 'ptlc_test',
);

class _FakeApi extends PteroApi {
  _FakeApi() : super(_account);

  List<ServerSummary> serverList = const <ServerSummary>[];
  Map<String, ResourceStats> resourceMap = const <String, ResourceStats>{};
  Object? serversFailure;
  Object? powerFailure;
  bool autoCpu = false;

  int serverCalls = 0;
  int resourceCalls = 0;
  final List<String> powerCalls = <String>[];

  @override
  Future<List<ServerSummary>> servers() async {
    serverCalls++;
    final failure = serversFailure;
    if (failure != null) throw failure;
    return serverList;
  }

  @override
  Future<ResourceStats> resources(String uuid) async {
    final call = ++resourceCalls;
    if (autoCpu) {
      return ResourceStats(state: 'running', cpuPercent: call.toDouble());
    }
    return resourceMap[uuid] ?? const ResourceStats(state: 'offline');
  }

  @override
  Future<void> power(String uuid, String signal) async {
    powerCalls.add('$uuid:$signal');
    final failure = powerFailure;
    if (failure != null) throw failure;
  }

  @override
  void close() {}
}

void main() {
  group('normalizeUrl', () {
    test('keeps panel subpaths and strips pasted API suffixes', () {
      expect(
        AppState.normalizeUrl('  panel.example.com/api/client/  '),
        'https://panel.example.com',
      );
      expect(
        AppState.normalizeUrl('https://host.tld/panel/'),
        'https://host.tld/panel',
      );
      expect(
        AppState.normalizeUrl('http://localhost:8080/api/'),
        'http://localhost:8080',
      );
      expect(
        AppState.normalizeUrl('https://panel.example.com/?ignored=1'),
        'https://panel.example.com',
      );
    });
  });

  group('addAccount validation', () {
    test(
      'rejects empty, cleartext and keyless input before networking',
      () async {
        final state = AppState();

        await expectLater(
          state.addAccount(label: 'Panel', url: '   ', key: 'key'),
          throwsA(
            isA<ApiException>().having(
              (failure) => failure.message,
              'message',
              contains('panel address'),
            ),
          ),
        );
        await expectLater(
          state.addAccount(
            label: 'Panel',
            url: 'http://panel.example.com',
            key: 'key',
          ),
          throwsA(
            isA<ApiException>().having(
              (failure) => failure.message,
              'message',
              contains('HTTPS'),
            ),
          ),
        );
        await expectLater(
          state.addAccount(
            label: 'Panel',
            url: 'panel.example.com',
            key: '   ',
          ),
          throwsA(
            isA<ApiException>().having(
              (failure) => failure.message,
              'message',
              contains('API key'),
            ),
          ),
        );

        expect(state.accounts, isEmpty);
        state.dispose();
      },
    );
  });

  group('account selection', () {
    test('falls back to the first account when the active id is unknown', () {
      final state = AppState();
      const first = Account(
        id: 'first',
        label: 'First',
        baseUrl: 'https://one.example.com',
        apiKey: 'key-one',
      );
      const second = Account(
        id: 'second',
        label: 'Second',
        baseUrl: 'https://two.example.com',
        apiKey: 'key-two',
      );
      state.accounts = [first, second];

      expect(state.account?.id, 'first');
      state.activeAccountId = 'second';
      expect(state.account?.id, 'second');
      state.activeAccountId = 'missing';
      expect(state.account?.id, 'first');
      state.dispose();
    });
  });

  group('server refresh', () {
    test('loads servers, stats and CPU history', () async {
      final state = AppState();
      final api = _FakeApi()
        ..serverList = const [
          ServerSummary(
            uuid: 'a',
            identifier: 'a',
            name: 'Alpha',
            status: 'offline',
          ),
          ServerSummary(
            uuid: 'b',
            identifier: 'b',
            name: 'Beta',
            status: 'offline',
          ),
        ]
        ..resourceMap = const {
          'a': ResourceStats(
            state: 'running',
            cpuPercent: 12.5,
            memoryBytes: 1024,
          ),
          'b': ResourceStats(state: 'offline'),
        };
      state.api = api;

      await state.refreshServers();

      expect(api.serverCalls, 1);
      expect(api.resourceCalls, 2);
      expect(state.servers, hasLength(2));
      expect(state.statsFor('a')?.cpuPercent, 12.5);
      expect(state.statsFor('a')?.memoryBytes, 1024);
      expect(state.cpuHistoryFor('a'), [12.5]);
      expect(state.stateFor(state.servers.first), 'running');
      expect(state.stateFor(state.servers.last), 'offline');
      expect(state.lastSynced, isNotNull);
      expect(state.loadingServers, isFalse);
      expect(state.serversError, isNull);
      state.dispose();
    });

    test(
      'reports panel failures without leaving the loading flag set',
      () async {
        final state = AppState();
        final api = _FakeApi()..serversFailure = ApiException('panel is down');
        state.api = api;

        await state.refreshServers();

        expect(state.serversError, 'panel is down');
        expect(state.servers, isEmpty);
        expect(state.loadingServers, isFalse);
        expect(api.resourceCalls, 0);
        state.dispose();
      },
    );

    test('keeps only the newest 48 CPU samples per server', () async {
      final state = AppState();
      final api = _FakeApi()..autoCpu = true;
      state.api = api;
      state.servers = const [
        ServerSummary(uuid: 'a', identifier: 'a', name: 'Alpha'),
      ];

      for (var index = 0; index < 50; index++) {
        await state.refreshStats();
      }

      final history = state.cpuHistoryFor('a');
      expect(history, hasLength(48));
      expect(history.first, 3);
      expect(history.last, 50);
      state.dispose();
    });

    test('stats can be seeded without a live sample', () {
      final state = AppState();

      state.setServerState('a', 'starting');

      expect(state.statsFor('a')?.state, 'starting');
      expect(state.statsFor('a')?.isActive, isTrue);
      state.dispose();
    });
  });

  group('power actions', () {
    test(
      'a rejected signal clears the pending state and keeps the error',
      () async {
        final state = AppState();
        final api = _FakeApi()..powerFailure = ApiException('Power denied');
        state.api = api;

        await expectLater(
          state.sendPower('a', 'start'),
          throwsA(
            isA<ApiException>().having(
              (failure) => failure.message,
              'message',
              'Power denied',
            ),
          ),
        );

        expect(api.powerCalls, ['a:start']);
        expect(state.isPowerPending('a'), isFalse);
        expect(state.powerFailedFor('a'), isTrue);
        expect(state.powerNoticeFor('a'), 'Power denied');
        state.dispose();
      },
    );
  });
}
