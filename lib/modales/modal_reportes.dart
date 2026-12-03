import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';

import '../servicios/api_service.dart';

class ModalReportes extends StatefulWidget {
  final double tasaUSD;
  final double tasaUSDT;

  const ModalReportes({
    super.key,
    required this.tasaUSD,
    required this.tasaUSDT,
  });

  @override
  State createState() => _ModalReportesState();
}

class _ModalReportesState extends State with SingleTickerProviderStateMixin {
  ModalReportes get _w => widget as ModalReportes;

  static const Color _azulHeader = Color(0xFF0F52BA);
  final NumberFormat _fmt =
      NumberFormat.currency(locale: 'es_VE', symbol: '', decimalDigits: 2);
  final DateFormat _fmtFecha = DateFormat('dd/MM/yyyy');
  final DateFormat _fmtApi = DateFormat('yyyy-MM-dd');

  late TabController _tabController;

  // Caché de tasas históricas: 'yyyy-MM-dd' -> {'BCV': double, 'USDT': double}
  final Map _cacheTasasPorFecha = {};
  List _historicoTasasOrdenado = [];

  // --- PESTAÑA 1: CIERRE Y ARQUEO DIARIO ---
  DateTime _fechaDiario = DateTime.now();
  bool _cargandoDiario = false;
  String? _errorDiario;
  Map? _dataDiario;

  // --- PESTAÑA 2: MOVIMIENTOS Y BÚSQUEDA INTELIGENTE ---
  late DateTime _fechaDesdeMov;
  DateTime _fechaHastaMov = DateTime.now();
  String _filtroDireccionMov = 'TODOS';
  final TextEditingController _busquedaMovCtrl = TextEditingController();
  bool _cargandoMov = false;
  String? _errorMov;
  List _movimientosPeriodo = [];

  // --- PESTAÑA 3: BALANCE MACRO ---
  late DateTime _fechaDesdeMacro;
  DateTime _fechaHastaMacro = DateTime.now();
  bool _cargandoMacro = false;
  String? _errorMacro;
  Map? _dataMacroEF;
  List _movimientosMacro = [];

  @override
  void initState() {
    super.initState();
    final hoy = DateTime.now();
    _fechaDesdeMov = DateTime(hoy.year, hoy.month, 1);
    _fechaDesdeMacro = DateTime(hoy.year, hoy.month, 1);

    _tabController = TabController(length: 3, vsync: this);
    _tabController.addListener(() {
      if (_tabController.indexIsChanging) return;
      if (_tabController.index == 1 &&
          _movimientosPeriodo.isEmpty &&
          !_cargandoMov) {
        _cargarMovimientosBusqueda();
      } else if (_tabController.index == 2 &&
          _dataMacroEF == null &&
          !_cargandoMacro) {
        _cargarBalanceMacro();
      }
    });

    _cargarCierreYArqueoDiario();
  }

  @override
  void dispose() {
    _tabController.dispose();
    _busquedaMovCtrl.dispose();
    super.dispose();
  }

  // ==========================================================================
  // UTILIDADES DE FORMATO Y NORMALIZACIÓN
  // ==========================================================================

  double _toDouble(dynamic v) {
    if (v == null) return 0.0;
    if (v is num) return v.toDouble();
    return double.tryParse(v.toString().replaceAll(',', '.')) ?? 0.0;
  }

  String _limpiarConcepto(dynamic raw) {
    var txt = (raw ?? '').toString().trim();
    if (txt.isEmpty) return '';
    txt = txt.replaceAll(RegExp(r'\|\s*IDEMP[^|]*', caseSensitive: false), '');
    txt = txt.replaceAll(
        RegExp(r'\[?\s*IDEMPOTENC(?:IA|Y)?[:=\s-]*[A-Za-z0-9_-]+\s*\]?',
            caseSensitive: false),
        '');
    txt = txt.replaceAll(
        RegExp(r'IDEMP[-_:][A-Za-z0-9_-]+', caseSensitive: false), '');
    return txt.replaceAll(RegExp(r'\s{2,}'), ' ').trim();
  }

  String _normalizarTexto(String texto) {
    return texto
        .toLowerCase()
        .replaceAll('á', 'a')
        .replaceAll('é', 'e')
        .replaceAll('í', 'i')
        .replaceAll('ó', 'o')
        .replaceAll('ú', 'u')
        .replaceAll('ü', 'u')
        .replaceAll('ñ', 'n');
  }

  String _extraerFechaIso(dynamic rawFecha) {
    final s = (rawFecha ?? '').toString().trim();
    if (s.length >= 10 && s[4] == '-' && s[7] == '-') {
      return s.substring(0, 10);
    }
    if (s.length >= 10 && s[2] == '/' && s[5] == '/') {
      final p = s.substring(0, 10).split('/');
      if (p.length == 3) return '${p[2]}-${p[1]}-${p[0]}';
    }
    return s;
  }

  bool _estaEnRango(String fechaIso, String desdeIso, String hastaIso) {
    if (fechaIso.isEmpty) return false;
    return fechaIso.compareTo(desdeIso) >= 0 &&
        fechaIso.compareTo(hastaIso) <= 0;
  }

  // ==========================================================================
  // BÚSQUEDA DE TASAS HISTÓRICAS POR FECHA (CON RETROCESO A ÚLTIMO DÍA HÁBIL)
  // ==========================================================================

  Future _asegurarHistoricoTasas({bool forzar = false}) async {
    if (_historicoTasasOrdenado.isNotEmpty && !forzar) return;

    final res = await _getApi('obtenerTasasHistorico', {});
    if (res is! Map) return;

    final rawList =
        res['historico'] ?? res['tasas'] ?? res['data'] ?? res['registros'];
    if (rawList is! List) return;

    final List parsed = [];
    for (final item in rawList) {
      if (item is! Map) continue;
      final fIso = _extraerFechaIso(
          item['FECHA'] ?? item['fecha'] ?? item['Fecha'] ?? '');
      if (fIso.isEmpty) continue;

      double bcv = 0.0;
      double usdt = 0.0;
      item.forEach((k, v) {
        final kUp = k.toString().toUpperCase().trim();
        if (kUp == 'BCV' || kUp == 'USD' || kUp == 'TASAUSD') {
          bcv = _toDouble(v);
        } else if (kUp == 'USDT' || kUp == 'TASAUSDT') {
          usdt = _toDouble(v);
        }
      });

      if (bcv > 0) {
        parsed.add({'fecha': fIso, 'BCV': bcv, 'USDT': usdt});
        _cacheTasasPorFecha[fIso] = {'BCV': bcv, 'USDT': usdt};
      }
    }

    parsed.sort((a, b) =>
        (a['fecha'] ?? '').toString().compareTo((b['fecha'] ?? '').toString()));
    _historicoTasasOrdenado = parsed;
  }

  Map _resolverTasaDesdeCache(String fechaIso) {
    if (fechaIso.isNotEmpty && _cacheTasasPorFecha[fechaIso] is Map) {
      return Map.from(_cacheTasasPorFecha[fechaIso] as Map);
    }

    if (_historicoTasasOrdenado.isNotEmpty && fechaIso.isNotEmpty) {
      Map? mejor;
      for (final reg in _historicoTasasOrdenado) {
        if (reg is! Map) continue;
        final f = (reg['fecha'] ?? '').toString();
        if (f.compareTo(fechaIso) <= 0) {
          mejor = reg;
        } else {
          break;
        }
      }
      if (mejor != null) {
        final mapa = {
          'BCV': _toDouble(mejor['BCV']),
          'USDT': _toDouble(mejor['USDT']) > 0
              ? _toDouble(mejor['USDT'])
              : _w.tasaUSDT,
        };
        _cacheTasasPorFecha[fechaIso] = mapa;
        return mapa;
      }
    }

    return {'BCV': _w.tasaUSD, 'USDT': _w.tasaUSDT};
  }

  Future _consultarTasasPorFechaServidor(String fechaIso) async {
    if (_cacheTasasPorFecha[fechaIso] is Map) {
      return Map.from(_cacheTasasPorFecha[fechaIso] as Map);
    }

    final res = await _getApi('obtenerTasasPorFecha', {'fecha': fechaIso});
    if (res is Map && res['status'] == 'SUCCESS') {
      final bcv = _toDouble(res['BCV'] ?? res['tasaUSD']);
      final usdt = _toDouble(res['USDT'] ?? res['tasaUSDT']);
      if (bcv > 0) {
        final mapa = {
          'BCV': bcv,
          'USDT': usdt > 0 ? usdt : _w.tasaUSDT,
        };
        _cacheTasasPorFecha[fechaIso] = mapa;
        return mapa;
      }
    }

    await _asegurarHistoricoTasas();
    return _resolverTasaDesdeCache(fechaIso);
  }

  /// Devuelve: 'INGRESO', 'EGRESO' o 'TRANSFERENCIA'
  String _direccionMovimiento(Map m) {
    final tipo = (m['tipo'] ?? '').toString().toUpperCase().trim();
    final cat = (m['categoria'] ?? '').toString().toUpperCase().trim();
    final signo = (m['signo'] ?? '').toString().trim();

    if (tipo.contains('COMPRA_DIVISA') ||
        tipo.contains('VENTA_DIVISA') ||
        tipo.contains('TRANSFERENCIA') ||
        tipo.contains('TRASPASO') ||
        tipo.contains('CANJE') ||
        cat.contains('COMPRA_DIVISA') ||
        cat.contains('TRANSFERENCIA')) {
      return 'TRANSFERENCIA';
    }

    if (signo == '+') return 'INGRESO';
    if (signo == '-') return 'EGRESO';

    if (tipo.contains('INGRESO') ||
        tipo.contains('VENTA') ||
        tipo.contains('CIERRE') ||
        tipo.contains('ENTRADA') ||
        tipo.contains('ABONO') ||
        cat.contains('VENTA') ||
        cat.contains('INGRESO')) {
      return 'INGRESO';
    }

    if (tipo.contains('EGRESO') ||
        tipo.contains('GASTO') ||
        tipo.contains('NOMINA') ||
        tipo.contains('NÓMINA') ||
        tipo.contains('LIQUIDACION') ||
        tipo.contains('PROVEEDOR') ||
        tipo.contains('SERVICIO') ||
        tipo.contains('PERSONAL') ||
        tipo.contains('SALIDA') ||
        tipo.contains('COMISION')) {
      return 'EGRESO';
    }

    return _toDouble(m['efectivo']) > 0 ? 'INGRESO' : 'EGRESO';
  }

  double _tasaMovimiento(Map m) {
    final moneda = (m['moneda'] ?? '').toString().toUpperCase().trim();
    if (moneda == 'USDT') {
      final tUsdt = _toDouble(m['tasaUsdt']);
      if (tUsdt > 0) return tUsdt;
      final t = _toDouble(m['tasa']);
      if (t > 0) return t;
      final fIso = _extraerFechaIso(m['fecha']);
      final hist = _resolverTasaDesdeCache(fIso);
      final hUsdt = _toDouble(hist['USDT']);
      if (hUsdt > 0) return hUsdt;
    }

    final tUsd = _toDouble(m['tasaUsd']);
    if (tUsd > 0) return tUsd;
    final t = _toDouble(m['tasa']);
    if (t > 0) return t;

    final fIso = _extraerFechaIso(m['fecha']);
    final hist = _resolverTasaDesdeCache(fIso);
    final hBcv = _toDouble(hist['BCV']);
    if (hBcv > 0) return hBcv;

    final tUsdt = _toDouble(m['tasaUsdt']);
    if (tUsdt > 0) return tUsdt;
    return _w.tasaUSD > 0 ? _w.tasaUSD : 1.0;
  }

  double _montoBsMovimiento(Map m) {
    final mBs = _toDouble(m['montoBs']).abs();
    if (mBs > 0) return mBs;

    final mNeto = _toDouble(m['montoNeto']).abs();
    final moneda = (m['moneda'] ?? '').toString().toUpperCase().trim();
    final tasa = _tasaMovimiento(m);

    if (mNeto > 0) {
      if ((moneda == 'USD' || moneda == 'USDT') &&
          _toDouble(m['monto']).abs() == mNeto &&
          tasa > 0) {
        return mNeto * tasa;
      }
      return mNeto;
    }

    final ef = _toDouble(m['efectivo']).abs();
    if (ef > 0) return ef;

    final monto = _toDouble(m['monto']).abs();
    if ((moneda == 'USD' || moneda == 'USDT') && tasa > 0) {
      return monto * tasa;
    }
    return monto;
  }

  double _montoUsdMovimiento(Map m) {
    final moneda = (m['moneda'] ?? '').toString().toUpperCase().trim();
    if (moneda == 'USD' || moneda == 'USDT') {
      final mOrig = _toDouble(m['monto']).abs();
      if (mOrig > 0) return mOrig;
    }
    final bs = _montoBsMovimiento(m);
    final tasa = _tasaMovimiento(m);
    return tasa > 0 ? bs / tasa : 0.0;
  }

  String _clasificarRubro(Map m) {
    final dir = _direccionMovimiento(m);
    final tipo = _normalizarTexto((m['tipo'] ?? '').toString());
    final cat = _normalizarTexto((m['categoria'] ?? '').toString());
    final conc = _normalizarTexto(_limpiarConcepto(m['concepto']));
    final todo = '$tipo $cat $conc';

    if (dir == 'TRANSFERENCIA') {
      return 'Cambios y Transferencias';
    }

    if (dir == 'INGRESO') {
      if (todo.contains('cierre') || todo.contains('venta')) {
        return 'Ventas y Cierres';
      }
      if (todo.contains('interes')) {
        return 'Intereses / Abonos';
      }
      return 'Otros Ingresos';
    }

    if (todo.contains('nomina') ||
        todo.contains('liquidacion') ||
        todo.contains('sueldo') ||
        todo.contains('prestacion')) {
      return 'Nómina y Liquidaciones';
    }
    if (todo.contains('proveedor') ||
        todo.contains('mercancia') ||
        todo.contains('factura') ||
        todo.contains('compra')) {
      return 'Proveedores y Mercancía';
    }
    if (todo.contains('personal') ||
        todo.contains('socio') ||
        todo.contains('retiro')) {
      return 'Gastos Personales';
    }
    if (todo.contains('comision')) {
      return 'Comisiones Bancarias';
    }
    if (todo.contains('servicio') ||
        todo.contains('luz') ||
        todo.contains('agua') ||
        todo.contains('internet') ||
        todo.contains('alquiler') ||
        todo.contains('moto') ||
        todo.contains('taxi') ||
        todo.contains('flete') ||
        todo.contains('gasto')) {
      return 'Servicios y Operativos';
    }
    return 'Otros Egresos';
  }

  Future _getApi(String action, Map params) async {
    try {
      final queryParams = params.entries
          .map((e) => '${e.key}=${Uri.encodeComponent(e.value.toString())}')
          .join('&');
      final url = queryParams.isEmpty
          ? '${ApiService.urlAppScript}?action=$action'
          : '${ApiService.urlAppScript}?action=$action&$queryParams';

      final response =
          await http.get(Uri.parse(url)).timeout(const Duration(seconds: 25));
      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body);
        if (decoded is Map) return Map.from(decoded);
      }
      return {
        'status': 'ERROR',
        'mensaje': 'Respuesta inválida (${response.statusCode})'
      };
    } catch (e) {
      return {'status': 'ERROR', 'mensaje': e.toString()};
    }
  }

  Future _seleccionarFecha(DateTime inicial) {
    return showDatePicker(
      context: context,
      initialDate: inicial,
      firstDate: DateTime(2024, 1, 1),
      lastDate: DateTime(2030, 12, 31),
    );
  }

  // ==========================================================================
  // CARGA DE DATOS POR PESTAÑA (CON TASAS HISTÓRICAS POR FECHA)
  // ==========================================================================

  Future _cargarCierreYArqueoDiario() async {
    setState(() {
      _cargandoDiario = true;
      _errorDiario = null;
    });
    final fechaStr = _fmtApi.format(_fechaDiario);

    final resultados = await Future.wait([
      _getApi('obtenerResumenDiarioPorCuenta', {'fecha': fechaStr}),
      _getApi('obtenerConsultasConFecha', {'fecha': fechaStr}),
      _consultarTasasPorFechaServidor(fechaStr),
    ]);

    if (!mounted) return;

    final resDiario = resultados[0];
    final resMovs = resultados[1];
    final tasasDia = resultados[2] is Map ? Map.from(resultados[2] as Map) : {};

    final double tasaBcvHist = _toDouble(tasasDia['BCV']) > 0
        ? _toDouble(tasasDia['BCV'])
        : _w.tasaUSD;
    final double tasaUsdtHist = _toDouble(tasasDia['USDT']) > 0
        ? _toDouble(tasasDia['USDT'])
        : _w.tasaUSDT;

    if (resDiario is Map && resDiario['status'] == 'SUCCESS') {
      final copia = Map.from(resDiario);
      if (_toDouble(copia['tasaBCV']) <= 0) copia['tasaBCV'] = tasaBcvHist;
      if (_toDouble(copia['tasaUSDT']) <= 0) copia['tasaUSDT'] = tasaUsdtHist;
      setState(() {
        _cargandoDiario = false;
        _dataDiario = copia;
      });
      return;
    }

    // Respaldo inteligente usando obtenerConsultasConFecha&fecha=YYYY-MM-DD + tasas históricas del día
    if (resMovs is Map && resMovs['status'] == 'SUCCESS') {
      final movs = List.from(resMovs['movimientos'] ?? []);
      double totalVentasBs = 0.0;
      double totalEntradasBs = 0.0;
      double totalSalidasBs = 0.0;
      double tasaBcvDia = tasaBcvHist;
      double tasaUsdtDia = tasaUsdtHist;

      final Map resumenPorCuenta = {};

      void acumularCuenta(
          String cuentaRaw, double ent, double sal, String mon) {
        final cta = cuentaRaw.trim();
        if (cta.isEmpty ||
            cta.toUpperCase() == 'VARIAS' ||
            cta.toUpperCase().contains('VENTAS / COBROS')) {
          return;
        }
        final entry = resumenPorCuenta.putIfAbsent(
          cta,
          () => {
            'id': cta,
            'nombre': cta,
            'moneda': mon,
            'saldoInicial': 0.0,
            'entradas': 0.0,
            'salidas': 0.0,
            'saldoFinal': 0.0,
          },
        );
        entry['entradas'] = _toDouble(entry['entradas']) + ent;
        entry['salidas'] = _toDouble(entry['salidas']) + sal;
        entry['saldoFinal'] =
            _toDouble(entry['entradas']) - _toDouble(entry['salidas']);
      }

      for (final item in movs) {
        if (item is! Map) continue;
        final dir = _direccionMovimiento(item);
        final bs = _montoBsMovimiento(item);
        final tUsd = _toDouble(item['tasaUsd']);
        final tUsdt = _toDouble(item['tasaUsdt']);
        if (tUsd > 0) tasaBcvDia = tUsd;
        if (tUsdt > 0) tasaUsdtDia = tUsdt;

        final tipoUp = (item['tipo'] ?? '').toString().toUpperCase();
        final catUp = (item['categoria'] ?? '').toString().toUpperCase();
        final origen = (item['origen'] ?? item['cuenta'] ?? '').toString();
        final destino = (item['destino'] ?? '').toString();
        final moneda = (item['moneda'] ?? 'BS').toString().toUpperCase();

        if (dir == 'INGRESO') {
          totalEntradasBs += bs;
          if (tipoUp.contains('VENTA') ||
              tipoUp.contains('CIERRE') ||
              catUp.contains('VENTA') ||
              origen.toUpperCase().contains('VENTAS')) {
            totalVentasBs += bs;
          }
          final ctaDest = destino.isNotEmpty ? destino : origen;
          acumularCuenta(ctaDest, bs, 0.0, 'BS');
        } else if (dir == 'EGRESO') {
          totalSalidasBs += bs;
          acumularCuenta(origen, 0.0, bs, 'BS');
        } else {
          // TRANSFERENCIA / COMPRA_DIVISA
          acumularCuenta(origen, 0.0, bs, 'BS');
          final montoDest = (moneda == 'USD' || moneda == 'USDT')
              ? _toDouble(item['monto']).abs()
              : bs;
          acumularCuenta(destino, montoDest, 0.0, moneda);
        }
      }

      setState(() {
        _cargandoDiario = false;
        _dataDiario = {
          'status': 'SUCCESS',
          'tasaBCV': tasaBcvDia,
          'tasaUSDT': tasaUsdtDia,
          'totalVentasBs': totalVentasBs,
          'totalEntradasBs': totalEntradasBs,
          'totalSalidasBs': totalSalidasBs,
          'cuentas': resumenPorCuenta.values.toList(),
        };
      });
      return;
    }

    setState(() {
      _cargandoDiario = false;
      _errorDiario = ((resDiario is Map ? resDiario['mensaje'] : null) ??
              'Error al cargar cierre y arqueo diario')
          .toString();
    });
  }

  Future _cargarMovimientosBusqueda() async {
    setState(() {
      _cargandoMov = true;
      _errorMov = null;
    });

    final resultados = await Future.wait([
      _getApi('obtenerConsultasConFecha', {'fecha': ''}),
      _asegurarHistoricoTasas(),
    ]);

    if (!mounted) return;

    final res = resultados[0];
    if (res is! Map || res['status'] != 'SUCCESS') {
      setState(() {
        _cargandoMov = false;
        _errorMov = ((res is Map ? res['mensaje'] : null) ??
                'Error al consultar movimientos')
            .toString();
      });
      return;
    }

    final desdeIso = _fmtApi.format(_fechaDesdeMov);
    final hastaIso = _fmtApi.format(_fechaHastaMov);

    final rawList = List.from(res['movimientos'] ?? []);
    final lista = [];
    for (final item in rawList) {
      if (item is Map) {
        final mapItem = Map.from(item);
        final fechaItem = _extraerFechaIso(mapItem['fecha']);
        if (_estaEnRango(fechaItem, desdeIso, hastaIso)) {
          mapItem['fecha'] = fechaItem;
          lista.add(mapItem);
        }
      }
    }

    lista.sort((a, b) =>
        (b['fecha'] ?? '').toString().compareTo((a['fecha'] ?? '').toString()));

    setState(() {
      _cargandoMov = false;
      _movimientosPeriodo = lista;
    });
  }

  Future _cargarBalanceMacro() async {
    setState(() {
      _cargandoMacro = true;
      _errorMacro = null;
    });

    final fDesde = _fmtApi.format(_fechaDesdeMacro);
    final fHasta = _fmtApi.format(_fechaHastaMacro);

    final resultados = await Future.wait([
      _getApi('obtenerEstadoFinanciero', {
        'fechaDesde': fDesde,
        'fechaHasta': fHasta,
      }),
      _getApi('obtenerConsultasConFecha', {'fecha': ''}),
      ApiService.obtenerSaldos(),
      _asegurarHistoricoTasas(),
    ]);

    if (!mounted) return;

    final resEF = resultados[0];
    final resMovs = resultados[1];
    final resSaldos = resultados[2];

    final tasasIniHist = _resolverTasaDesdeCache(fDesde);
    final tasasFinHist = _resolverTasaDesdeCache(fHasta);

    final listaMovs = [];
    if (resMovs is Map && resMovs['status'] == 'SUCCESS') {
      for (final item in List.from(resMovs['movimientos'] ?? [])) {
        if (item is Map) {
          final mapItem = Map.from(item);
          final fechaItem = _extraerFechaIso(mapItem['fecha']);
          if (_estaEnRango(fechaItem, fDesde, fHasta)) {
            mapItem['fecha'] = fechaItem;
            listaMovs.add(mapItem);
          }
        }
      }
    }

    if (resEF is Map && resEF['status'] == 'SUCCESS') {
      setState(() {
        _cargandoMacro = false;
        _dataMacroEF = resEF;
        _movimientosMacro = listaMovs;
      });
      return;
    }

    // Cálculo consolidado usando tasas históricas de inicio y cierre del corte
    double ingGlobalBs = 0.0;
    double egrGlobalBs = 0.0;
    double tasaIni = _toDouble(tasasIniHist['BCV']) > 0
        ? _toDouble(tasasIniHist['BCV'])
        : _w.tasaUSD;
    double tasaFin = _toDouble(tasasFinHist['BCV']) > 0
        ? _toDouble(tasasFinHist['BCV'])
        : _w.tasaUSD;

    final Map cuentasMap = {};
    if (resSaldos is Map) {
      final mapaSaldos =
          (resSaldos.containsKey('saldos') && resSaldos['saldos'] is Map)
              ? Map.from(resSaldos['saldos'])
              : resSaldos;

      mapaSaldos.forEach((k, v) {
        final nombre = k.toString().trim();
        final up = nombre.toUpperCase();
        if (nombre.isEmpty ||
            up == 'STATUS' ||
            up == 'EXITO' ||
            up == 'MESSAGE' ||
            up.contains('PAGO MOVIL') ||
            up.contains('PAGO MÓVIL')) {
          return;
        }
        final saldoActual = _toDouble(v is Map ? v['monto'] : v);
        final esDivisa = up.contains('USD') || up.contains('USDT');
        final tasaUsdtFin = _toDouble(tasasFinHist['USDT']) > 0
            ? _toDouble(tasasFinHist['USDT'])
            : _w.tasaUSDT;
        final tasaCta = up.contains('USDT') ? tasaUsdtFin : tasaFin;
        final saldoActualBs = esDivisa ? saldoActual * tasaCta : saldoActual;

        cuentasMap[nombre] = {
          'id': nombre,
          'nombre': nombre,
          'ingresosBs': 0.0,
          'egresosBs': 0.0,
          'saldoFinalBs': saldoActualBs,
          'saldoFinalUsd': tasaFin > 0 ? saldoActualBs / tasaFin : 0.0,
          'saldoInicialBs': saldoActualBs,
          'saldoInicialUsd': tasaIni > 0 ? saldoActualBs / tasaIni : 0.0,
          'devaluacionUsd': 0.0,
        };
      });
    }

    for (final item in listaMovs) {
      if (item is! Map) continue;
      final dir = _direccionMovimiento(item);
      final bs = _montoBsMovimiento(item);
      final origen = (item['origen'] ?? item['cuenta'] ?? '').toString().trim();
      final destino = (item['destino'] ?? '').toString().trim();

      if (dir == 'INGRESO') {
        ingGlobalBs += bs;
        final ctaDest = destino.isNotEmpty ? destino : origen;
        if (cuentasMap.containsKey(ctaDest)) {
          cuentasMap[ctaDest]['ingresosBs'] =
              _toDouble(cuentasMap[ctaDest]['ingresosBs']) + bs;
        }
      } else if (dir == 'EGRESO') {
        egrGlobalBs += bs;
        if (cuentasMap.containsKey(origen)) {
          cuentasMap[origen]['egresosBs'] =
              _toDouble(cuentasMap[origen]['egresosBs']) + bs;
        }
      } else {
        if (cuentasMap.containsKey(origen)) {
          cuentasMap[origen]['egresosBs'] =
              _toDouble(cuentasMap[origen]['egresosBs']) + bs;
        }
        if (cuentasMap.containsKey(destino)) {
          cuentasMap[destino]['ingresosBs'] =
              _toDouble(cuentasMap[destino]['ingresosBs']) + bs;
        }
      }
    }

    double devTotalUsd = 0.0;
    for (final entry in cuentasMap.values) {
      final cta = entry as Map;
      final sFinBs = _toDouble(cta['saldoFinalBs']);
      final ingBs = _toDouble(cta['ingresosBs']);
      final egrBs = _toDouble(cta['egresosBs']);
      final sIniBs = sFinBs - ingBs + egrBs;
      final sIniUsd = tasaIni > 0 ? sIniBs / tasaIni : 0.0;
      final sFinUsd = tasaFin > 0 ? sFinBs / tasaFin : 0.0;
      final devUsd = (tasaIni > 0 && tasaFin > 0 && sIniBs > 0)
          ? (sIniBs / tasaFin) - (sIniBs / tasaIni)
          : 0.0;

      cta['saldoInicialBs'] = sIniBs;
      cta['saldoInicialUsd'] = sIniUsd;
      cta['saldoFinalUsd'] = sFinUsd;
      cta['devaluacionUsd'] = devUsd;
      devTotalUsd += devUsd;
    }

    setState(() {
      _cargandoMacro = false;
      _movimientosMacro = listaMovs;
      _dataMacroEF = {
        'status': 'SUCCESS',
        'tasas': {'inicial': tasaIni, 'final': tasaFin},
        'resumenGlobal': {
          'ingresosBs': ingGlobalBs,
          'egresosBs': egrGlobalBs,
          'devaluacionUsd': devTotalUsd,
        },
        'cuentas': cuentasMap.values.toList(),
      };
    });
  }

  // ==========================================================================
  // BUILD PRINCIPAL
  // ==========================================================================

  @override
  Widget build(BuildContext context) {
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 18),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      child: Container(
        width: 1020,
        height: 640,
        color: Colors.white,
        child: Column(
          children: [
            Container(
              height: 42,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: const BoxDecoration(
                color: _azulHeader,
                borderRadius: BorderRadius.vertical(top: Radius.circular(8)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.analytics_outlined,
                      color: Colors.white, size: 17),
                  const SizedBox(width: 8),
                  const Text(
                    "REPORTES Y CONSULTAS",
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.bold,
                      fontSize: 12.5,
                      letterSpacing: 0.4,
                    ),
                  ),
                  const Spacer(),
                  IconButton(
                    icon:
                        const Icon(Icons.close, color: Colors.white, size: 18),
                    onPressed: () => Navigator.of(context).pop(),
                    tooltip: "Cerrar",
                  ),
                ],
              ),
            ),
            Container(
              color: Colors.grey.shade100,
              child: TabBar(
                controller: _tabController,
                labelColor: _azulHeader,
                unselectedLabelColor: Colors.grey.shade700,
                indicatorColor: _azulHeader,
                indicatorWeight: 2.5,
                labelStyle:
                    const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                tabs: const [
                  Tab(
                    height: 36,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.point_of_sale, size: 14),
                        SizedBox(width: 6),
                        Text("CIERRE Y ARQUEO DIARIO"),
                      ],
                    ),
                  ),
                  Tab(
                    height: 36,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.manage_search, size: 15),
                        SizedBox(width: 6),
                        Text("MOVIMIENTOS Y BÚSQUEDA"),
                      ],
                    ),
                  ),
                  Tab(
                    height: 36,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.account_balance, size: 14),
                        SizedBox(width: 6),
                        Text("BALANCE MACRO"),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: TabBarView(
                controller: _tabController,
                children: [
                  _buildTabCierreYArqueoDiario(),
                  _buildTabMovimientosYBusqueda(),
                  _buildTabBalanceMacro(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ==========================================================================
  // PESTAÑA 1: CIERRE Y ARQUEO DIARIO (FOTO EXACTA DEL DÍA)
  // ==========================================================================

  Widget _buildTabCierreYArqueoDiario() {
    final tasaBCV = _toDouble(_dataDiario?['tasaBCV']) > 0
        ? _toDouble(_dataDiario?['tasaBCV'])
        : _w.tasaUSD;
    final tasaUSDT = _toDouble(_dataDiario?['tasaUSDT']) > 0
        ? _toDouble(_dataDiario?['tasaUSDT'])
        : _w.tasaUSDT;

    final totalVentasBs = _toDouble(_dataDiario?['totalVentasBs']);
    final totalVentasUsdRaw = _toDouble(_dataDiario?['totalVentasUsd']);
    final totalVentasUsd = totalVentasUsdRaw > 0
        ? totalVentasUsdRaw
        : (tasaBCV > 0 ? totalVentasBs / tasaBCV : 0.0);

    final rawEntradasBs = _toDouble(_dataDiario?['totalEntradasBs']);
    final totalSalidasBs = _toDouble(_dataDiario?['totalSalidasBs']);
    final cuentas = List.from(_dataDiario?['cuentas'] ?? []);

    double sumaEntradasCuentasBs = 0.0;
    for (final item in cuentas) {
      if (item is! Map) continue;
      final nombreUp =
          (item['nombre'] ?? item['cuenta'] ?? '').toString().toUpperCase();
      final moneda = (item['moneda'] ?? '').toString().toUpperCase();
      final esUsdt = moneda == 'USDT' || nombreUp.contains('USDT');
      final esUsd = !esUsdt && (moneda == 'USD' || nombreUp.contains('USD'));
      final factor = esUsdt ? tasaUSDT : (esUsd ? tasaBCV : 1.0);

      final ini = _toDouble(item['saldoInicial'] ?? item['inicial']);
      final ent = _toDouble(item['entradas'] ?? item['ingresos']);
      final sal = _toDouble(item['salidas'] ?? item['egresos']);
      final fin = item.containsKey('saldoFinal')
          ? _toDouble(item['saldoFinal'])
          : (ini + ent - sal);

      final diff = fin - ini;
      final entEfectiva = (ent == 0 && sal == 0 && diff > 0.009) ? diff : ent;
      sumaEntradasCuentasBs += entEfectiva * factor;
    }

    final totalEntradasBs = rawEntradasBs > 0
        ? rawEntradasBs
        : (sumaEntradasCuentasBs > 0 ? sumaEntradasCuentasBs : totalVentasBs);
    final flujoNetoBs = totalEntradasBs - totalSalidasBs;

    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _buildBotonFecha(_fechaDiario, () async {
                final f = await _seleccionarFecha(_fechaDiario);
                if (f is DateTime) {
                  setState(() => _fechaDiario = f);
                  _cargarCierreYArqueoDiario();
                }
              }),
              const SizedBox(width: 8),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed:
                      _cargandoDiario ? null : _cargarCierreYArqueoDiario,
                  icon: const Icon(Icons.refresh, size: 14),
                  label:
                      const Text("Actualizar", style: TextStyle(fontSize: 11)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _azulHeader,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(5)),
                  ),
                ),
              ),
              const Spacer(),
              Text(
                "BCV: ${tasaBCV.toStringAsFixed(2)} Bs/\$  |  USDT: ${tasaUSDT.toStringAsFixed(2)} Bs",
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: Colors.grey.shade700),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (_cargandoDiario)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorDiario != null)
            Expanded(
              child: Center(
                child: Text(_errorDiario!,
                    style: const TextStyle(color: Colors.red, fontSize: 12)),
              ),
            )
          else ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _buildMetricaPlano(
                      "Ventas del Día",
                      "${_fmt.format(totalVentasBs)} Bs",
                      "≈ \$ ${_fmt.format(totalVentasUsd)}",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Total Entradas",
                      "+${_fmt.format(totalEntradasBs)} Bs",
                      "≈ \$ ${_fmt.format(tasaBCV > 0 ? totalEntradasBs / tasaBCV : 0)}",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Total Salidas",
                      "-${_fmt.format(totalSalidasBs)} Bs",
                      "≈ \$ ${_fmt.format(tasaBCV > 0 ? totalSalidasBs / tasaBCV : 0)}",
                      Colors.red.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Flujo Neto del Día",
                      "${flujoNetoBs >= 0 ? '+' : ''}${_fmt.format(flujoNetoBs)} Bs",
                      "≈ \$ ${_fmt.format(tasaBCV > 0 ? flujoNetoBs / tasaBCV : 0)}",
                      flujoNetoBs >= 0 ? _azulHeader : Colors.red.shade800,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: cuentas.isEmpty
                  ? Center(
                      child: Text(
                        "Sin actividad registrada por cuenta en esta fecha.",
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey.shade600),
                      ),
                    )
                  : Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(color: Colors.grey.shade300),
                      ),
                      child: Column(
                        children: [
                          Container(
                            height: 30,
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            decoration: BoxDecoration(
                              color: Colors.grey.shade100,
                              borderRadius: const BorderRadius.vertical(
                                  top: Radius.circular(5)),
                              border: Border(
                                  bottom:
                                      BorderSide(color: Colors.grey.shade300)),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  flex: 3,
                                  child: Text("CUENTA",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("INICIAL",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("ENTRADAS",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("SALIDAS",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("NETO DÍA",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("SALDO FINAL",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                const SizedBox(width: 26),
                              ],
                            ),
                          ),
                          Expanded(
                            child: ListView.separated(
                              itemCount: cuentas.length,
                              separatorBuilder: (_, __) => Divider(
                                  height: 1, color: Colors.grey.shade200),
                              itemBuilder: (context, idx) {
                                final cta = Map.from(cuentas[idx] as Map);
                                final idCta =
                                    (cta['id'] ?? cta['cuentaId'] ?? '')
                                        .toString();
                                final nombre =
                                    (cta['nombre'] ?? cta['cuenta'] ?? 'Cuenta')
                                        .toString();
                                final nombreUp = nombre.toUpperCase();
                                final moneda = (cta['moneda'] ?? '')
                                    .toString()
                                    .toUpperCase();

                                final esUsdt = moneda == 'USDT' ||
                                    nombreUp.contains('USDT');
                                final esUsd = !esUsdt &&
                                    (moneda == 'USD' ||
                                        nombreUp.contains('USD') ||
                                        nombreUp.contains('\$'));
                                final esDivisa = esUsdt || esUsd;
                                final tasaConv = esUsdt ? tasaUSDT : tasaBCV;
                                final simboloDiv = esUsdt ? 'USDT' : '\$';

                                final saldoIni = _toDouble(
                                    cta['saldoInicial'] ??
                                        cta['inicial'] ??
                                        cta['saldoAnterior']);
                                final entradasRaw = _toDouble(cta['entradas'] ??
                                    cta['ingresos'] ??
                                    cta['totalEntradas']);
                                final salidasRaw = _toDouble(cta['salidas'] ??
                                    cta['egresos'] ??
                                    cta['totalSalidas']);
                                final saldoFin = cta.containsKey('saldoFinal')
                                    ? _toDouble(cta['saldoFinal'])
                                    : (cta.containsKey('saldo')
                                        ? _toDouble(cta['saldo'])
                                        : (saldoIni +
                                            entradasRaw -
                                            salidasRaw));

                                final diffSaldo = saldoFin - saldoIni;
                                final entradas = (entradasRaw == 0 &&
                                        salidasRaw == 0 &&
                                        diffSaldo > 0.009)
                                    ? diffSaldo
                                    : entradasRaw;
                                final salidas = (entradasRaw == 0 &&
                                        salidasRaw == 0 &&
                                        diffSaldo < -0.009)
                                    ? diffSaldo.abs()
                                    : salidasRaw;
                                final neto = entradas - salidas;

                                String fmtPri(double v,
                                    {bool conSigno = false}) {
                                  final pref = conSigno && v > 0 ? '+' : '';
                                  if (esDivisa) {
                                    return "$pref$simboloDiv ${_fmt.format(v)}";
                                  }
                                  return "$pref${_fmt.format(v)} Bs";
                                }

                                String fmtSec(double v) {
                                  if (esDivisa) {
                                    return "≈ ${_fmt.format(v * tasaConv)} Bs";
                                  }
                                  return "\$ ${_fmt.format(tasaBCV > 0 ? v / tasaBCV : 0)}";
                                }

                                final fechaApi = _fmtApi.format(_fechaDiario);

                                return InkWell(
                                  onTap: () => _abrirSubModalMovimientos(
                                    cuentaId: idCta.isNotEmpty ? idCta : nombre,
                                    nombreCuenta: nombre,
                                    fechaDesde: fechaApi,
                                    fechaHasta: fechaApi,
                                    tasaRef: tasaBCV,
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10, vertical: 7),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Text(
                                            nombre,
                                            style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.bold),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            fmtPri(saldoIni),
                                            fmtSec(saldoIni),
                                            colorBs: Colors.grey.shade800,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            entradas > 0
                                                ? fmtPri(entradas,
                                                    conSigno: true)
                                                : fmtPri(0),
                                            fmtSec(entradas),
                                            colorBs: entradas > 0
                                                ? Colors.green.shade700
                                                : Colors.grey.shade500,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            salidas > 0
                                                ? (esDivisa
                                                    ? "-$simboloDiv ${_fmt.format(salidas)}"
                                                    : "-${_fmt.format(salidas)} Bs")
                                                : fmtPri(0),
                                            fmtSec(salidas),
                                            colorBs: salidas > 0
                                                ? Colors.red.shade700
                                                : Colors.grey.shade500,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            fmtPri(neto, conSigno: true),
                                            fmtSec(neto),
                                            colorBs: neto >= 0
                                                ? _azulHeader
                                                : Colors.red.shade800,
                                            negrita: true,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            fmtPri(saldoFin),
                                            fmtSec(saldoFin),
                                            colorBs: saldoFin < 0
                                                ? Colors.red.shade800
                                                : Colors.black87,
                                            negrita: true,
                                          ),
                                        ),
                                        SizedBox(
                                          width: 26,
                                          child: Align(
                                            alignment: Alignment.centerRight,
                                            child: Icon(Icons.chevron_right,
                                                size: 16,
                                                color: Colors.grey.shade500),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ],
        ],
      ),
    );
  }

  // ==========================================================================
  // PESTAÑA 2: MOVIMIENTOS Y BÚSQUEDA INTELIGENTE
  // ==========================================================================

  Widget _buildTabMovimientosYBusqueda() {
    final rawQuery = _normalizarTexto(_busquedaMovCtrl.text.trim());
    final tokens =
        rawQuery.split(RegExp(r'\s+')).where((t) => t.isNotEmpty).toList();

    final filtrados = _movimientosPeriodo.where((item) {
      if (item is! Map) return false;
      final dir = _direccionMovimiento(item);
      if (_filtroDireccionMov == 'INGRESO' && dir != 'INGRESO') return false;
      if (_filtroDireccionMov == 'EGRESO' && dir != 'EGRESO') return false;
      if (_filtroDireccionMov == 'TRANSFERENCIA' && dir != 'TRANSFERENCIA') {
        return false;
      }

      if (tokens.isNotEmpty) {
        final textoBuscable = _normalizarTexto([
          _limpiarConcepto(item['concepto']),
          (item['categoria'] ?? '').toString(),
          (item['tipo'] ?? '').toString(),
          (item['origen'] ?? '').toString(),
          (item['destino'] ?? '').toString(),
          (item['cuenta'] ?? '').toString(),
          (item['fecha'] ?? '').toString(),
        ].join(' '));

        for (final token in tokens) {
          if (!textoBuscable.contains(token)) return false;
        }
      }
      return true;
    }).toList();

    double sumaIngresosBs = 0.0;
    double sumaIngresosUsd = 0.0;
    double sumaEgresosBs = 0.0;
    double sumaEgresosUsd = 0.0;

    for (final item in filtrados) {
      final m = item as Map;
      final dir = _direccionMovimiento(m);
      final montoAbs = _montoBsMovimiento(m);
      final equivUsd = _montoUsdMovimiento(m);

      if (dir == 'INGRESO') {
        sumaIngresosBs += montoAbs;
        sumaIngresosUsd += equivUsd;
      } else if (dir == 'EGRESO') {
        sumaEgresosBs += montoAbs;
        sumaEgresosUsd += equivUsd;
      }
    }

    final balanceNetoBs = sumaIngresosBs - sumaEgresosBs;
    final balanceNetoUsd = sumaIngresosUsd - sumaEgresosUsd;

    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Text("Desde:",
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
              const SizedBox(width: 5),
              _buildBotonFecha(_fechaDesdeMov, () async {
                final f = await _seleccionarFecha(_fechaDesdeMov);
                if (f is DateTime) setState(() => _fechaDesdeMov = f);
              }),
              const SizedBox(width: 6),
              const Text("Hasta:",
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
              const SizedBox(width: 5),
              _buildBotonFecha(_fechaHastaMov, () async {
                final f = await _seleccionarFecha(_fechaHastaMov);
                if (f is DateTime) setState(() => _fechaHastaMov = f);
              }),
              const SizedBox(width: 8),
              Expanded(
                child: SizedBox(
                  height: 30,
                  child: TextField(
                    controller: _busquedaMovCtrl,
                    onChanged: (_) => setState(() {}),
                    style: const TextStyle(fontSize: 11.5),
                    decoration: InputDecoration(
                      hintText:
                          "Buscar: ej. marcos, caja de carton, proveedor, nomina, BBVA...",
                      prefixIcon: const Icon(Icons.search, size: 16),
                      suffixIcon: _busquedaMovCtrl.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear, size: 14),
                              onPressed: () {
                                _busquedaMovCtrl.clear();
                                setState(() {});
                              },
                            )
                          : null,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                      border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(5)),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              _buildChipDireccion('TODOS', 'Todos'),
              const SizedBox(width: 4),
              _buildChipDireccion('INGRESO', 'Ingresos'),
              const SizedBox(width: 4),
              _buildChipDireccion('EGRESO', 'Egresos'),
              const SizedBox(width: 4),
              _buildChipDireccion('TRANSFERENCIA', 'Cambios'),
              const SizedBox(width: 8),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed: _cargandoMov ? null : _cargarMovimientosBusqueda,
                  icon: const Icon(Icons.refresh, size: 14),
                  label:
                      const Text("Consultar", style: TextStyle(fontSize: 11)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _azulHeader,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(5)),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (_cargandoMov)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorMov != null)
            Expanded(
              child: Center(
                child: Text(_errorMov!,
                    style: const TextStyle(color: Colors.red, fontSize: 12)),
              ),
            )
          else ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _buildMetricaPlano(
                      "Ingresos Filtrados",
                      "+${_fmt.format(sumaIngresosBs)} Bs",
                      "≈ \$ ${_fmt.format(sumaIngresosUsd)}",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Egresos Filtrados",
                      "-${_fmt.format(sumaEgresosBs)} Bs",
                      "≈ \$ ${_fmt.format(sumaEgresosUsd)}",
                      Colors.red.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Balance Neto Filtrado",
                      "${balanceNetoBs >= 0 ? '+' : ''}${_fmt.format(balanceNetoBs)} Bs",
                      "≈ \$ ${_fmt.format(balanceNetoUsd)}",
                      balanceNetoBs >= 0 ? _azulHeader : Colors.red.shade800,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Coincidencias",
                      "${filtrados.length} registros",
                      "De ${_movimientosPeriodo.length} en el rango",
                      Colors.black87,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: filtrados.isEmpty
                  ? Center(
                      child: Text(
                        "No se encontraron movimientos con ese criterio en el rango seleccionado.",
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey.shade600),
                      ),
                    )
                  : Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(color: Colors.grey.shade300),
                      ),
                      child: Column(
                        children: [
                          Container(
                            height: 30,
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            decoration: BoxDecoration(
                              color: Colors.grey.shade100,
                              borderRadius: const BorderRadius.vertical(
                                  top: Radius.circular(5)),
                              border: Border(
                                  bottom:
                                      BorderSide(color: Colors.grey.shade300)),
                            ),
                            child: Row(
                              children: [
                                SizedBox(
                                  width: 82,
                                  child: Text("FECHA",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 5,
                                  child: Text("CONCEPTO / RUBRO",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 2,
                                  child: Text("ORIGEN / DESTINO",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 2,
                                  child: Text("MONTO (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                const SizedBox(width: 78),
                              ],
                            ),
                          ),
                          Expanded(
                            child: ListView.separated(
                              itemCount: filtrados.length,
                              separatorBuilder: (_, __) => Divider(
                                  height: 1, color: Colors.grey.shade200),
                              itemBuilder: (context, idx) {
                                final m = filtrados[idx] as Map;
                                final dir = _direccionMovimiento(m);
                                final esIng = dir == 'INGRESO';
                                final esTransf = dir == 'TRANSFERENCIA';
                                final fecha = (m['fecha'] ?? '').toString();
                                final rubro = _clasificarRubro(m);
                                final concepto =
                                    _limpiarConcepto(m['concepto']);
                                final origen = (m['origen'] ?? '').toString();
                                final destino = (m['destino'] ?? '').toString();
                                final cuentaTxt = esTransf &&
                                        origen.isNotEmpty &&
                                        destino.isNotEmpty
                                    ? "$origen → $destino"
                                    : (esIng
                                        ? (destino.isNotEmpty
                                            ? destino
                                            : origen)
                                        : (origen.isNotEmpty
                                            ? origen
                                            : destino));

                                final idTx = (m['idTx'] ?? '').toString();
                                final tipoUp =
                                    (m['tipo'] ?? '').toString().toUpperCase();
                                final esNomina = tipoUp.contains('NOMINA') ||
                                    tipoUp.contains('LIQUIDACION');

                                final montoAbs = _montoBsMovimiento(m);
                                final equivUsd = _montoUsdMovimiento(m);
                                final monedaOrig = (m['moneda'] ?? '')
                                    .toString()
                                    .toUpperCase();
                                final sufijoDiv =
                                    monedaOrig == 'USDT' ? 'USDT' : '\$';

                                final prefijoMonto =
                                    esTransf ? '↔ ' : (esIng ? '+' : '-');
                                final colorMonto = esTransf
                                    ? Colors.blueGrey.shade700
                                    : (esIng
                                        ? Colors.green.shade700
                                        : Colors.red.shade700);

                                return Padding(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 10, vertical: 6),
                                  child: Row(
                                    children: [
                                      SizedBox(
                                        width: 82,
                                        child: Text(
                                          fecha,
                                          style: TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w600,
                                              color: Colors.grey.shade700),
                                        ),
                                      ),
                                      Expanded(
                                        flex: 5,
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              concepto.isNotEmpty
                                                  ? concepto
                                                  : (m['categoria'] ??
                                                          m['tipo'] ??
                                                          '')
                                                      .toString(),
                                              style: const TextStyle(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.bold),
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                            const SizedBox(height: 1),
                                            Text(
                                              rubro,
                                              style: TextStyle(
                                                fontSize: 9.5,
                                                fontWeight: FontWeight.w600,
                                                color: colorMonto,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      Expanded(
                                        flex: 2,
                                        child: Text(
                                          cuentaTxt,
                                          style: TextStyle(
                                              fontSize: 10.5,
                                              color: Colors.grey.shade800),
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                      Expanded(
                                        flex: 2,
                                        child: _buildCeldaDual(
                                          "$prefijoMonto${_fmt.format(montoAbs)} Bs",
                                          "≈ $sufijoDiv ${_fmt.format(equivUsd)}",
                                          colorBs: colorMonto,
                                          negrita: true,
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      SizedBox(
                                        width: 70,
                                        height: 26,
                                        child: esNomina
                                            ? OutlinedButton.icon(
                                                onPressed: () =>
                                                    _abrirSubModalRecibo(
                                                        idTx: idTx,
                                                        fallback: m),
                                                icon: const Icon(
                                                    Icons.receipt_outlined,
                                                    size: 12),
                                                label: const Text("Recibo",
                                                    style: TextStyle(
                                                        fontSize: 10)),
                                                style: OutlinedButton.styleFrom(
                                                  foregroundColor: _azulHeader,
                                                  side: BorderSide(
                                                      color:
                                                          Colors.blue.shade200),
                                                  padding: const EdgeInsets
                                                      .symmetric(horizontal: 5),
                                                ),
                                              )
                                            : const SizedBox.shrink(),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildChipDireccion(String valor, String etiqueta) {
    final activo = _filtroDireccionMov == valor;
    return InkWell(
      onTap: () => setState(() => _filtroDireccionMov = valor),
      borderRadius: BorderRadius.circular(5),
      child: Container(
        height: 30,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: activo ? _azulHeader : Colors.grey.shade100,
          borderRadius: BorderRadius.circular(5),
          border:
              Border.all(color: activo ? _azulHeader : Colors.grey.shade300),
        ),
        child: Text(
          etiqueta,
          style: TextStyle(
            fontSize: 10,
            fontWeight: FontWeight.bold,
            color: activo ? Colors.white : Colors.black87,
          ),
        ),
      ),
    );
  }

  // ==========================================================================
  // PESTAÑA 3: BALANCE MACRO (CONSOLIDADO INTELIGENTE POR RANGO)
  // ==========================================================================

  Widget _buildTabBalanceMacro() {
    final diasRango =
        _fechaHastaMacro.difference(_fechaDesdeMacro).inDays.abs() + 1;

    final tasasMap = Map.from(_dataMacroEF?['tasas'] ?? {});
    final tasaIni = _toDouble(tasasMap['inicial']) > 0
        ? _toDouble(tasasMap['inicial'])
        : _w.tasaUSD;
    final tasaFin = _toDouble(tasasMap['final']) > 0
        ? _toDouble(tasasMap['final'])
        : _w.tasaUSD;

    final globalMap = Map.from(_dataMacroEF?['resumenGlobal'] ?? {});
    final ingGlobal = _toDouble(globalMap['ingresosBs']);
    final egrGlobal = _toDouble(globalMap['egresosBs']);
    final flujoMacroBs = ingGlobal - egrGlobal;
    final devGlobalUsd = _toDouble(globalMap['devaluacionUsd']);
    final cuentas = List.from(_dataMacroEF?['cuentas'] ?? []);

    final Map totalesRubroBs = {};
    for (final item in _movimientosMacro) {
      if (item is! Map) continue;
      final rubro = _clasificarRubro(item);
      final montoAbs = _montoBsMovimiento(item);
      totalesRubroBs[rubro] = _toDouble(totalesRubroBs[rubro]) + montoAbs;
    }

    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Text("Desde:",
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
              const SizedBox(width: 6),
              _buildBotonFecha(_fechaDesdeMacro, () async {
                final f = await _seleccionarFecha(_fechaDesdeMacro);
                if (f is DateTime) setState(() => _fechaDesdeMacro = f);
              }),
              const SizedBox(width: 8),
              const Text("Hasta:",
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
              const SizedBox(width: 6),
              _buildBotonFecha(_fechaHastaMacro, () async {
                final f = await _seleccionarFecha(_fechaHastaMacro);
                if (f is DateTime) setState(() => _fechaHastaMacro = f);
              }),
              const SizedBox(width: 8),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed: _cargandoMacro ? null : _cargarBalanceMacro,
                  icon: const Icon(Icons.search, size: 14),
                  label:
                      const Text("Consultar", style: TextStyle(fontSize: 11)),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _azulHeader,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(5)),
                  ),
                ),
              ),
              const Spacer(),
              Text(
                "Corte: $diasRango ${diasRango == 1 ? 'día' : 'días'}  |  BCV Inicio: ${tasaIni.toStringAsFixed(2)}  |  Cierre: ${tasaFin.toStringAsFixed(2)}",
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: Colors.grey.shade700),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (_cargandoMacro)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorMacro != null)
            Expanded(
              child: Center(
                child: Text(_errorMacro!,
                    style: const TextStyle(color: Colors.red, fontSize: 12)),
              ),
            )
          else ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _buildMetricaPlano(
                      "Ingresos del Período",
                      "+${_fmt.format(ingGlobal)} Bs",
                      "≈ \$ ${_fmt.format(tasaFin > 0 ? ingGlobal / tasaFin : 0)}",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Egresos del Período",
                      "-${_fmt.format(egrGlobal)} Bs",
                      "≈ \$ ${_fmt.format(tasaFin > 0 ? egrGlobal / tasaFin : 0)}",
                      Colors.red.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Flujo Neto Macro",
                      "${flujoMacroBs >= 0 ? '+' : ''}${_fmt.format(flujoMacroBs)} Bs",
                      "≈ \$ ${_fmt.format(tasaFin > 0 ? flujoMacroBs / tasaFin : 0)}",
                      flujoMacroBs >= 0 ? _azulHeader : Colors.red.shade800,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Efecto Cambiario (BCV)",
                      "${devGlobalUsd >= 0 ? '+' : ''}\$ ${_fmt.format(devGlobalUsd)}",
                      devGlobalUsd < 0
                          ? "Impacto por devaluación"
                          : "Variación neta en divisas",
                      devGlobalUsd < 0
                          ? Colors.red.shade800
                          : Colors.green.shade700,
                    ),
                  ),
                ],
              ),
            ),
            if (totalesRubroBs.isNotEmpty) ...[
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: totalesRubroBs.entries.map((entry) {
                    final rubroNombre = entry.key.toString();
                    final montoBs = _toDouble(entry.value);
                    final montoUsd = tasaFin > 0 ? montoBs / tasaFin : 0.0;
                    final esVenta = rubroNombre.contains('Venta') ||
                        rubroNombre.contains('Ingreso') ||
                        rubroNombre.contains('Intereses');
                    return Container(
                      margin: const EdgeInsets.only(right: 8),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: esVenta
                            ? Colors.green.shade50
                            : Colors.blueGrey.shade50,
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(
                          color: esVenta
                              ? Colors.green.shade200
                              : Colors.blueGrey.shade200,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            rubroNombre,
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.bold,
                              color: Colors.grey.shade800,
                            ),
                          ),
                          Text(
                            "${_fmt.format(montoBs)} Bs  (\$ ${_fmt.format(montoUsd)})",
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.bold,
                              color: esVenta
                                  ? Colors.green.shade800
                                  : Colors.black87,
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
            const SizedBox(height: 8),
            Expanded(
              child: cuentas.isEmpty
                  ? Center(
                      child: Text(
                        "Sin saldos o movimientos en el rango seleccionado.",
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey.shade600),
                      ),
                    )
                  : Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(color: Colors.grey.shade300),
                      ),
                      child: Column(
                        children: [
                          Container(
                            height: 30,
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            decoration: BoxDecoration(
                              color: Colors.grey.shade100,
                              borderRadius: const BorderRadius.vertical(
                                  top: Radius.circular(5)),
                              border: Border(
                                  bottom:
                                      BorderSide(color: Colors.grey.shade300)),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  flex: 3,
                                  child: Text("CUENTA",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("INICIAL (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("ENTRADAS (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("SALIDAS (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("FINAL (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 2,
                                  child: Text("BCV (\$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                const SizedBox(width: 26),
                              ],
                            ),
                          ),
                          Expanded(
                            child: ListView.separated(
                              itemCount: cuentas.length,
                              separatorBuilder: (_, __) => Divider(
                                  height: 1, color: Colors.grey.shade200),
                              itemBuilder: (context, idx) {
                                final cta = Map.from(cuentas[idx] as Map);
                                final idCta = (cta['id'] ?? '').toString();
                                final nombre =
                                    (cta['nombre'] ?? 'Cuenta').toString();
                                final sIniBs = _toDouble(cta['saldoInicialBs']);
                                final sIniUsd =
                                    _toDouble(cta['saldoInicialUsd']);
                                final ingBs = _toDouble(cta['ingresosBs']);
                                final egrBs = _toDouble(cta['egresosBs']);
                                final sFinBs = _toDouble(cta['saldoFinalBs']);
                                final sFinUsd = _toDouble(cta['saldoFinalUsd']);
                                final devUsd = _toDouble(cta['devaluacionUsd']);

                                return InkWell(
                                  onTap: () => _abrirSubModalMovimientos(
                                    cuentaId: idCta.isNotEmpty ? idCta : nombre,
                                    nombreCuenta: nombre,
                                    fechaDesde:
                                        _fmtApi.format(_fechaDesdeMacro),
                                    fechaHasta:
                                        _fmtApi.format(_fechaHastaMacro),
                                    tasaRef: tasaFin,
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10, vertical: 7),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Text(
                                            nombre,
                                            style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.bold),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            "${_fmt.format(sIniBs)} Bs",
                                            "\$ ${_fmt.format(sIniUsd)}",
                                            colorBs: Colors.grey.shade800,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            ingBs > 0
                                                ? "+${_fmt.format(ingBs)} Bs"
                                                : "0,00 Bs",
                                            "\$ ${_fmt.format(tasaFin > 0 ? ingBs / tasaFin : 0)}",
                                            colorBs: ingBs > 0
                                                ? Colors.green.shade700
                                                : Colors.grey.shade500,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            egrBs > 0
                                                ? "-${_fmt.format(egrBs)} Bs"
                                                : "0,00 Bs",
                                            "\$ ${_fmt.format(tasaFin > 0 ? egrBs / tasaFin : 0)}",
                                            colorBs: egrBs > 0
                                                ? Colors.red.shade700
                                                : Colors.grey.shade500,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            "${_fmt.format(sFinBs)} Bs",
                                            "\$ ${_fmt.format(sFinUsd)}",
                                            colorBs: sFinBs < 0
                                                ? Colors.red.shade800
                                                : _azulHeader,
                                            negrita: true,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 2,
                                          child: Text(
                                            "${devUsd >= 0 ? '+' : ''}\$${_fmt.format(devUsd)}",
                                            textAlign: TextAlign.right,
                                            style: TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w600,
                                              color: devUsd < 0
                                                  ? Colors.red.shade700
                                                  : Colors.grey.shade600,
                                            ),
                                          ),
                                        ),
                                        SizedBox(
                                          width: 26,
                                          child: Align(
                                            alignment: Alignment.centerRight,
                                            child: Icon(Icons.chevron_right,
                                                size: 16,
                                                color: Colors.grey.shade500),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ],
        ],
      ),
    );
  }

  // ==========================================================================
  // SUB-MODAL 1: ESTADO DE CUENTA DETALLADO
  // ==========================================================================

  void _abrirSubModalMovimientos({
    required String cuentaId,
    required String nombreCuenta,
    required String fechaDesde,
    required String fechaHasta,
    required double tasaRef,
  }) {
    String filtroTipo = 'TODOS';
    final tasa = tasaRef > 0 ? tasaRef : _w.tasaUSD;
    final futureEstadoCuenta =
        _getApi('obtenerConsultasConFecha', {'fecha': ''});

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          return Dialog(
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            child: Container(
              width: 800,
              height: 540,
              color: Colors.white,
              child: Column(
                children: [
                  Container(
                    height: 40,
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    decoration: const BoxDecoration(
                      color: _azulHeader,
                      borderRadius:
                          BorderRadius.vertical(top: Radius.circular(8)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.account_balance_wallet_outlined,
                            color: Colors.white, size: 16),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            "MOVIMIENTOS: $nombreCuenta ($fechaDesde al $fechaHasta)",
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close,
                              color: Colors.white, size: 17),
                          onPressed: () => Navigator.of(ctx).pop(),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                    color: Colors.grey.shade50,
                    child: Row(
                      children: [
                        ...['TODOS', 'INGRESO', 'EGRESO'].map((f) {
                          final activo = filtroTipo == f;
                          final label = f == 'TODOS'
                              ? 'Todos'
                              : (f == 'INGRESO' ? 'Entradas' : 'Salidas');
                          return Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: InkWell(
                              onTap: () => setModalState(() => filtroTipo = f),
                              borderRadius: BorderRadius.circular(4),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: activo ? _azulHeader : Colors.white,
                                  borderRadius: BorderRadius.circular(4),
                                  border: Border.all(
                                      color: activo
                                          ? _azulHeader
                                          : Colors.grey.shade300),
                                ),
                                child: Text(
                                  label,
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                    color:
                                        activo ? Colors.white : Colors.black87,
                                  ),
                                ),
                              ),
                            ),
                          );
                        }),
                        const Spacer(),
                        Text(
                          "Ref. BCV: ${tasa.toStringAsFixed(2)} Bs/\$",
                          style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: Colors.grey.shade700),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: FutureBuilder(
                      future: futureEstadoCuenta,
                      builder: (context, snapshot) {
                        if (snapshot.connectionState ==
                            ConnectionState.waiting) {
                          return const Center(
                              child: CircularProgressIndicator());
                        }
                        final raw = snapshot.data;
                        if (raw is! Map || raw['status'] != 'SUCCESS') {
                          final msg = raw is Map ? raw['mensaje'] : null;
                          return Center(
                            child: Text(
                              (msg ?? 'No se pudieron cargar los movimientos.')
                                  .toString(),
                              style: const TextStyle(
                                  fontSize: 11, color: Colors.grey),
                            ),
                          );
                        }

                        final ctaUp = nombreCuenta.toUpperCase().trim();
                        final idUp = cuentaId.toUpperCase().trim();

                        double tIng = 0.0;
                        double tEgr = 0.0;
                        final listaCuenta = [];

                        for (final item
                            in List.from(raw['movimientos'] ?? [])) {
                          if (item is! Map) continue;
                          final fIso = _extraerFechaIso(item['fecha']);
                          if (!_estaEnRango(fIso, fechaDesde, fechaHasta)) {
                            continue;
                          }

                          final origUp =
                              (item['origen'] ?? item['cuenta'] ?? '')
                                  .toString()
                                  .toUpperCase()
                                  .trim();
                          final destUp = (item['destino'] ?? '')
                              .toString()
                              .toUpperCase()
                              .trim();
                          final dir = _direccionMovimiento(item);
                          final bs = _montoBsMovimiento(item);

                          bool esEntradaCta = false;
                          bool esSalidaCta = false;

                          if (dir == 'INGRESO') {
                            if (destUp == ctaUp ||
                                destUp == idUp ||
                                (destUp.isEmpty &&
                                    (origUp == ctaUp || origUp == idUp))) {
                              esEntradaCta = true;
                            }
                          } else if (dir == 'EGRESO') {
                            if (origUp == ctaUp || origUp == idUp) {
                              esSalidaCta = true;
                            }
                          } else {
                            if (destUp == ctaUp || destUp == idUp) {
                              esEntradaCta = true;
                            } else if (origUp == ctaUp || origUp == idUp) {
                              esSalidaCta = true;
                            }
                          }

                          if (!esEntradaCta && !esSalidaCta) continue;

                          if (esEntradaCta) {
                            tIng += bs;
                          } else {
                            tEgr += bs;
                          }

                          if (filtroTipo == 'INGRESO' && !esEntradaCta) {
                            continue;
                          }
                          if (filtroTipo == 'EGRESO' && !esSalidaCta) continue;

                          final copia = Map.from(item);
                          copia['_esEntradaCta'] = esEntradaCta;
                          copia['fecha'] = fIso;
                          listaCuenta.add(copia);
                        }

                        final netoCta = tIng - tEgr;

                        return Column(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 8),
                              decoration: BoxDecoration(
                                border: Border(
                                    bottom: BorderSide(
                                        color: Colors.grey.shade200)),
                              ),
                              child: Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  _buildMiniDatoDual(
                                    "Registros",
                                    "${listaCuenta.length} movs",
                                    "$fechaDesde → $fechaHasta",
                                  ),
                                  _buildMiniDatoDual(
                                    "Entradas Cuenta",
                                    "+${_fmt.format(tIng)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? tIng / tasa : 0)}",
                                    color: Colors.green.shade700,
                                  ),
                                  _buildMiniDatoDual(
                                    "Salidas Cuenta",
                                    "-${_fmt.format(tEgr)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? tEgr / tasa : 0)}",
                                    color: Colors.red.shade700,
                                  ),
                                  _buildMiniDatoDual(
                                    "Variación Neta",
                                    "${netoCta >= 0 ? '+' : ''}${_fmt.format(netoCta)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? netoCta / tasa : 0)}",
                                    color: netoCta >= 0
                                        ? _azulHeader
                                        : Colors.red.shade800,
                                  ),
                                ],
                              ),
                            ),
                            Expanded(
                              child: listaCuenta.isEmpty
                                  ? const Center(
                                      child: Text(
                                        "Sin movimientos con este filtro.",
                                        style: TextStyle(
                                            fontSize: 11, color: Colors.grey),
                                      ),
                                    )
                                  : ListView.separated(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 12, vertical: 6),
                                      itemCount: listaCuenta.length,
                                      separatorBuilder: (_, __) =>
                                          const Divider(height: 1),
                                      itemBuilder: (context, i) {
                                        final m =
                                            Map.from(listaCuenta[i] as Map);
                                        final esIng =
                                            m['_esEntradaCta'] == true;
                                        final montoAbs = _montoBsMovimiento(m);
                                        final equivUsd = _montoUsdMovimiento(m);
                                        final conceptoLimpio =
                                            _limpiarConcepto(m['concepto']);

                                        return Padding(
                                          padding: const EdgeInsets.symmetric(
                                              vertical: 6, horizontal: 4),
                                          child: Row(
                                            children: [
                                              SizedBox(
                                                width: 78,
                                                child: Text(
                                                  (m['fecha'] ?? '').toString(),
                                                  style: TextStyle(
                                                      fontSize: 10,
                                                      color:
                                                          Colors.grey.shade600),
                                                ),
                                              ),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment:
                                                      CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      conceptoLimpio.isNotEmpty
                                                          ? conceptoLimpio
                                                          : (m['categoria'] ??
                                                                  m['tipo'] ??
                                                                  '')
                                                              .toString(),
                                                      style: const TextStyle(
                                                          fontSize: 11,
                                                          fontWeight:
                                                              FontWeight.w600),
                                                      maxLines: 2,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                    ),
                                                    Text(
                                                      "${m['categoria'] ?? m['tipo'] ?? ''}",
                                                      style: TextStyle(
                                                          fontSize: 9,
                                                          color: Colors
                                                              .grey.shade600),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                              const SizedBox(width: 10),
                                              Column(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.end,
                                                children: [
                                                  Text(
                                                    "${esIng ? '+' : '-'}${_fmt.format(montoAbs)} Bs",
                                                    style: TextStyle(
                                                      fontSize: 11,
                                                      fontWeight:
                                                          FontWeight.bold,
                                                      color: esIng
                                                          ? Colors
                                                              .green.shade700
                                                          : Colors.red.shade700,
                                                    ),
                                                  ),
                                                  Text(
                                                    "≈ \$ ${_fmt.format(equivUsd)}",
                                                    style: TextStyle(
                                                        fontSize: 9.5,
                                                        color: Colors
                                                            .grey.shade600),
                                                  ),
                                                ],
                                              ),
                                            ],
                                          ),
                                        );
                                      },
                                    ),
                            ),
                          ],
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  // ==========================================================================
  // SUB-MODAL 2: DETALLE DE RECIBO DE NÓMINA
  // ==========================================================================

  void _abrirSubModalRecibo({
    required String idTx,
    required Map fallback,
  }) {
    final futureRecibo = _getApi('obtenerDetalleRecibo', {'idTx': idTx});

    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        child: Container(
          width: 520,
          constraints: const BoxConstraints(maxHeight: 580),
          color: Colors.white,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                height: 40,
                padding: const EdgeInsets.symmetric(horizontal: 14),
                decoration: const BoxDecoration(
                  color: _azulHeader,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(8)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.receipt_long,
                        color: Colors.white, size: 16),
                    const SizedBox(width: 8),
                    const Text(
                      "RECIBO DE PAGO",
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                      ),
                    ),
                    const Spacer(),
                    IconButton(
                      icon: const Icon(Icons.close,
                          color: Colors.white, size: 17),
                      onPressed: () => Navigator.of(ctx).pop(),
                    ),
                  ],
                ),
              ),
              Flexible(
                child: FutureBuilder(
                  future: futureRecibo,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Padding(
                        padding: EdgeInsets.all(32),
                        child: Center(child: CircularProgressIndicator()),
                      );
                    }

                    final rawData = snapshot.data;
                    final ok = rawData is Map &&
                        rawData['status'] == 'SUCCESS' &&
                        rawData['recibo'] is Map;

                    if (!ok) {
                      final netoFb = _montoBsMovimiento(fallback);
                      final equivFb = _montoUsdMovimiento(fallback);
                      return Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              "RESUMEN DE TRANSACCIÓN",
                              style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                  color: Colors.grey),
                            ),
                            const SizedBox(height: 8),
                            Text(_limpiarConcepto(fallback['concepto']),
                                style: const TextStyle(
                                    fontSize: 12, fontWeight: FontWeight.bold)),
                            const SizedBox(height: 8),
                            Text(
                                "Fecha: ${fallback['fecha'] ?? ''}  |  Cuenta: ${fallback['origen'] ?? ''}",
                                style: const TextStyle(fontSize: 11)),
                            const SizedBox(height: 6),
                            Text(
                              "Monto Neto: ${_fmt.format(netoFb)} Bs  (≈ \$ ${_fmt.format(equivFb)})",
                              style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.bold,
                                  color: _azulHeader),
                            ),
                          ],
                        ),
                      );
                    }

                    final r = Map.from(rawData['recibo'] as Map);
                    final detSemana = _toDouble(r['detSemana']);
                    final detPrest = _toDouble(r['detPrestaciones']);
                    final detVac = _toDouble(r['detVacaciones']);
                    final detUtil = _toDouble(r['detUtilidades']);
                    final detAyuda = _toDouble(r['detAyudaFamiliar']);
                    final detBono = _toDouble(r['detBonoAlimenticio']);
                    final detCom = _toDouble(r['detComision']);
                    final descDeuda = _toDouble(r['descuentoDeuda']);
                    final descFaltas = _toDouble(r['descuentoFaltas']);
                    final montoUsd = _toDouble(r['montoUSD']);
                    final montoBs = _toDouble(r['montoBs']);
                    final tasa = _toDouble(r['tasa']);
                    final nuevaDeuda = _toDouble(r['nuevoSaldoDeuda']);

                    return SingleChildScrollView(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            (r['nombre'] ?? '').toString(),
                            style: const TextStyle(
                                fontSize: 14, fontWeight: FontWeight.bold),
                          ),
                          Text(
                            "C.I.: ${r['cedula'] ?? ''}   |   Fecha: ${r['fecha'] ?? ''}",
                            style: TextStyle(
                                fontSize: 11, color: Colors.grey.shade700),
                          ),
                          Text(
                            "Cuenta(s) de pago: ${r['cuenta'] ?? ''}",
                            style: TextStyle(
                                fontSize: 11, color: Colors.grey.shade700),
                          ),
                          const Divider(height: 18),
                          if (detSemana > 0)
                            _buildLineaRecibo("Sueldo / Semana",
                                "\$ ${_fmt.format(detSemana)}"),
                          if (detPrest > 0)
                            _buildLineaRecibo("Prestaciones Sociales",
                                "\$ ${_fmt.format(detPrest)}"),
                          if (detVac > 0)
                            _buildLineaRecibo(
                                "Vacaciones", "\$ ${_fmt.format(detVac)}"),
                          if (detUtil > 0)
                            _buildLineaRecibo(
                                "Utilidades", "\$ ${_fmt.format(detUtil)}"),
                          if (detAyuda > 0)
                            _buildLineaRecibo("Ayuda Familiar",
                                "\$ ${_fmt.format(detAyuda)}"),
                          if (detBono > 0)
                            _buildLineaRecibo("Bono Alimenticio",
                                "\$ ${_fmt.format(detBono)}"),
                          if (detCom > 0)
                            _buildLineaRecibo(
                                "Comisión / Bono", "\$ ${_fmt.format(detCom)}"),
                          if (descDeuda > 0)
                            _buildLineaRecibo("Descuento Préstamo",
                                "-\$ ${_fmt.format(descDeuda)}",
                                color: Colors.red.shade700),
                          if (descFaltas > 0)
                            _buildLineaRecibo("Descuento Faltas",
                                "-\$ ${_fmt.format(descFaltas)}",
                                color: Colors.red.shade700),
                          const Divider(height: 18),
                          _buildLineaRecibo("Neto a Pagar (USD)",
                              "\$ ${_fmt.format(montoUsd)}",
                              negrita: true),
                          _buildLineaRecibo("Tasa BCV Aplicada",
                              "${tasa.toStringAsFixed(2)} Bs/\$"),
                          _buildLineaRecibo(
                              "Neto Pagado (Bs)", "${_fmt.format(montoBs)} Bs",
                              negrita: true, color: _azulHeader),
                          if (nuevaDeuda > 0 || descDeuda > 0) ...[
                            const SizedBox(height: 6),
                            _buildLineaRecibo("Saldo Préstamo Restante",
                                "\$ ${_fmt.format(nuevaDeuda)}",
                                color: Colors.orange.shade900),
                          ],
                          if ((r['textoLegal'] ?? '')
                              .toString()
                              .isNotEmpty) ...[
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: Colors.grey.shade100,
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text(
                                _limpiarConcepto(r['textoLegal']),
                                style: TextStyle(
                                    fontSize: 10, color: Colors.grey.shade800),
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLineaRecibo(String label, String valor,
      {bool negrita = false, Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: negrita ? FontWeight.bold : FontWeight.normal,
            ),
          ),
          Text(
            valor,
            style: TextStyle(
              fontSize: 11,
              fontWeight: negrita ? FontWeight.bold : FontWeight.w600,
              color: color ?? Colors.black87,
            ),
          ),
        ],
      ),
    );
  }

  // ==========================================================================
  // COMPONENTES AUXILIARES DE UI
  // ==========================================================================

  TextStyle _estiloHeaderTabla() {
    return TextStyle(
      fontSize: 9.5,
      fontWeight: FontWeight.bold,
      color: Colors.grey.shade700,
      letterSpacing: 0.3,
    );
  }

  Widget _buildCeldaDual(
    String textoBs,
    String textoUsd, {
    required Color colorBs,
    bool negrita = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Text(
          textoBs,
          style: TextStyle(
            fontSize: 11,
            fontWeight: negrita ? FontWeight.bold : FontWeight.w600,
            color: colorBs,
          ),
        ),
        Text(
          textoUsd,
          style: TextStyle(
            fontSize: 9.5,
            color: Colors.grey.shade600,
          ),
        ),
      ],
    );
  }

  Widget _buildBotonFecha(DateTime fecha, VoidCallback onTap) {
    return SizedBox(
      height: 30,
      child: OutlinedButton.icon(
        onPressed: onTap,
        icon: const Icon(Icons.calendar_today, size: 13, color: _azulHeader),
        label: Text(
          _fmtFecha.format(fecha),
          style: const TextStyle(fontSize: 11, color: Colors.black87),
        ),
        style: OutlinedButton.styleFrom(
          padding: const EdgeInsets.symmetric(horizontal: 10),
          side: BorderSide(color: Colors.grey.shade300),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(5)),
        ),
      ),
    );
  }

  Widget _buildMetricaPlano(
      String titulo, String principal, String secundario, Color color) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(titulo,
            style: TextStyle(fontSize: 10.5, color: Colors.grey.shade700)),
        const SizedBox(height: 1),
        Text(
          principal,
          style: TextStyle(
              fontSize: 13.5, fontWeight: FontWeight.bold, color: color),
        ),
        Text(
          secundario,
          style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600),
        ),
      ],
    );
  }

  Widget _buildMiniDatoDual(String label, String valorBs, String valorUsd,
      {Color? color}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label,
            style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600)),
        Text(
          valorBs,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.bold,
            color: color ?? Colors.black87,
          ),
        ),
        Text(
          valorUsd,
          style: TextStyle(fontSize: 9.5, color: Colors.grey.shade600),
        ),
      ],
    );
  }
}
