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
  State<ModalReportes> createState() => _ModalReportesState();
}

class _ModalReportesState extends State<ModalReportes>
    with SingleTickerProviderStateMixin {
  static const Color _azulHeader = Color(0xFF0F52BA);
  final NumberFormat _fmt =
      NumberFormat.currency(locale: 'es_VE', symbol: '', decimalDigits: 2);
  final DateFormat _fmtFecha = DateFormat('dd/MM/yyyy');
  final DateFormat _fmtApi = DateFormat('yyyy-MM-dd');

  late TabController _tabController;

  // --- ESTADO PESTAÑA 1: CIERRE DIARIO ---
  DateTime _fechaCierre = DateTime.now();
  bool _cargandoCierre = false;
  String? _errorCierre;
  Map? _dataCierre;

  // --- ESTADO PESTAÑA 2: DIARIO POR CUENTA ---
  DateTime _fechaDiarioCta = DateTime.now();
  bool _cargandoDiarioCta = false;
  String? _errorDiarioCta;
  Map<String, dynamic>? _dataDiarioCta;

  // --- ESTADO PESTAÑA 3: ESTADO FINANCIERO ---
  late DateTime _fechaDesdeEF;
  DateTime _fechaHastaEF = DateTime.now();
  bool _cargandoEF = false;
  String? _errorEF;
  Map? _dataEF;

  // --- ESTADO PESTAÑA 4: NÓMINA ---
  late DateTime _fechaDesdeNom;
  DateTime _fechaHastaNom = DateTime.now();
  String _filtroTipoNom = 'TODOS';
  final TextEditingController _busquedaNomCtrl = TextEditingController();
  bool _cargandoNom = false;
  String? _errorNom;
  List _pagosNomina = [];

  @override
  void initState() {
    super.initState();
    final hoy = DateTime.now();
    _fechaDesdeEF = DateTime(hoy.year, hoy.month, 1);
    _fechaDesdeNom = DateTime(hoy.year, hoy.month, 1);

    _tabController = TabController(length: 4, vsync: this);
    _tabController.addListener(() {
      if (_tabController.indexIsChanging) return;
      if (_tabController.index == 1 &&
          _dataDiarioCta == null &&
          !_cargandoDiarioCta) {
        _cargarDiarioPorCuenta();
      } else if (_tabController.index == 2 && _dataEF == null && !_cargandoEF) {
        _cargarEstadoFinanciero();
      } else if (_tabController.index == 3 &&
          _pagosNomina.isEmpty &&
          !_cargandoNom) {
        _cargarNomina();
      }
    });

    _cargarCierreDiario();
  }

  @override
  void dispose() {
    _tabController.dispose();
    _busquedaNomCtrl.dispose();
    super.dispose();
  }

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

  Future _getApi(String action, Map params) async {
    try {
      final queryParams = params.entries
          .map((e) => '${e.key}=${Uri.encodeComponent(e.value.toString())}')
          .join('&');
      final url = queryParams.isEmpty
          ? '${ApiService.urlAppScript}?action=$action'
          : '${ApiService.urlAppScript}?action=$action&$queryParams';

      final response =
          await http.get(Uri.parse(url)).timeout(const Duration(seconds: 22));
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
  // CARGA DE DATOS POR PESTAÑA
  // ==========================================================================

  Future _cargarCierreDiario() async {
    setState(() {
      _cargandoCierre = true;
      _errorCierre = null;
    });
    final res = await _getApi('obtenerResumenCierreDiario', {
      'fecha': _fmtApi.format(_fechaCierre),
    });
    if (!mounted) return;
    setState(() {
      _cargandoCierre = false;
      if (res is Map && res['status'] == 'SUCCESS') {
        _dataCierre = res;
      } else {
        _errorCierre =
            (res?['mensaje'] ?? 'Error al cargar cierre diario').toString();
      }
    });
  }

  Future<void> _cargarDiarioPorCuenta() async {
    setState(() {
      _cargandoDiarioCta = true;
      _errorDiarioCta = null;
    });
    final res = await ApiService.obtenerResumenDiarioPorCuenta(
      _fmtApi.format(_fechaDiarioCta),
    );
    if (!mounted) return;
    setState(() {
      _cargandoDiarioCta = false;
      if (res['status'] == 'SUCCESS') {
        _dataDiarioCta = res;
      } else {
        _errorDiarioCta =
            (res['mensaje'] ?? 'Error al cargar resumen diario por cuenta')
                .toString();
      }
    });
  }

  Future _cargarEstadoFinanciero() async {
    setState(() {
      _cargandoEF = true;
      _errorEF = null;
    });
    final res = await _getApi('obtenerEstadoFinanciero', {
      'fechaDesde': _fmtApi.format(_fechaDesdeEF),
      'fechaHasta': _fmtApi.format(_fechaHastaEF),
    });
    if (!mounted) return;
    setState(() {
      _cargandoEF = false;
      if (res is Map && res['status'] == 'SUCCESS') {
        _dataEF = res;
      } else {
        _errorEF =
            (res?['mensaje'] ?? 'Error al cargar estado financiero').toString();
      }
    });
  }

  Future _cargarNomina() async {
    setState(() {
      _cargandoNom = true;
      _errorNom = null;
    });
    final res = await _getApi('obtenerConsultasConFecha', {
      'fechaDesde': _fmtApi.format(_fechaDesdeNom),
      'fechaHasta': _fmtApi.format(_fechaHastaNom),
    });
    if (!mounted) return;
    if (res is! Map || res['status'] != 'SUCCESS') {
      setState(() {
        _cargandoNom = false;
        _errorNom = (res?['mensaje'] ?? 'Error al consultar pagos de nómina')
            .toString();
      });
      return;
    }

    final rawMovs = List.from(res['movimientos'] ?? []);
    final listaNom = [];

    for (final item in rawMovs) {
      if (item is! Map) continue;
      final m = Map.from(item);
      final tipo = (m['tipo'] ?? '').toString().toUpperCase();
      final cat = (m['categoria'] ?? '').toString().toUpperCase();
      if (tipo.contains('NOMINA') ||
          tipo.contains('LIQUIDACION') ||
          cat == 'NOMINA' ||
          cat == 'LIQUIDACION') {
        listaNom.add(m);
      }
    }

    listaNom.sort((a, b) =>
        (b['fecha'] ?? '').toString().compareTo((a['fecha'] ?? '').toString()));

    setState(() {
      _cargandoNom = false;
      _pagosNomina = listaNom;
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
                        Text("CIERRE DIARIO"),
                      ],
                    ),
                  ),
                  Tab(
                    height: 36,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.account_balance_wallet_outlined, size: 14),
                        SizedBox(width: 6),
                        Text("DIARIO POR CUENTA"),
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
                        Text("ESTADO FINANCIERO"),
                      ],
                    ),
                  ),
                  Tab(
                    height: 36,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.badge_outlined, size: 14),
                        SizedBox(width: 6),
                        Text("NÓMINA"),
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
                  _buildTabCierreDiario(),
                  _buildTabDiarioPorCuenta(),
                  _buildTabEstadoFinanciero(),
                  _buildTabNomina(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ==========================================================================
  // PESTAÑA 1: CIERRE DIARIO (TABLA COMPACTA CON REFERENCIAL EN $)
  // ==========================================================================

  Widget _buildTabCierreDiario() {
    final tasaDia = _toDouble(_dataCierre?['tasaBCV']) > 0
        ? _toDouble(_dataCierre?['tasaBCV'])
        : widget.tasaUSD;
    final totalVentas = _toDouble(_dataCierre?['totalVentasDia']);
    final totalEgresos = _toDouble(_dataCierre?['totalEgresosDia']);
    final netoJornada = totalVentas - totalEgresos;
    final cuentas = List.from(_dataCierre?['cuentas'] ?? []);

    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _buildBotonFecha(_fechaCierre, () async {
                final f = await _seleccionarFecha(_fechaCierre);
                if (f is DateTime) {
                  setState(() => _fechaCierre = f);
                  _cargarCierreDiario();
                }
              }),
              const SizedBox(width: 8),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed: _cargandoCierre ? null : _cargarCierreDiario,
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
                "Tasa BCV: ${tasaDia.toStringAsFixed(2)} Bs/\$",
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: Colors.grey.shade700),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (_cargandoCierre)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorCierre != null)
            Expanded(
              child: Center(
                child: Text(_errorCierre!,
                    style: const TextStyle(color: Colors.red, fontSize: 12)),
              ),
            )
          else ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _buildMetricaPlano(
                      "Venta total del día",
                      "${_fmt.format(totalVentas)} Bs",
                      "≈ \$ ${_fmt.format(tasaDia > 0 ? totalVentas / tasaDia : 0)}",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Egresos / Gastos del día",
                      "${_fmt.format(totalEgresos)} Bs",
                      "≈ \$ ${_fmt.format(tasaDia > 0 ? totalEgresos / tasaDia : 0)}",
                      Colors.red.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Balance neto de jornada",
                      "${_fmt.format(netoJornada)} Bs",
                      "≈ \$ ${_fmt.format(tasaDia > 0 ? netoJornada / tasaDia : 0)}",
                      netoJornada >= 0 ? _azulHeader : Colors.red.shade800,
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
                        "Sin movimientos por cuenta en esta jornada.",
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
                            padding: const EdgeInsets.symmetric(horizontal: 12),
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
                                  child: Text("INGRESOS (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("EGRESOS (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("NETO JORNADA (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                const SizedBox(width: 28),
                              ],
                            ),
                          ),
                          Expanded(
                            child: ListView.separated(
                              itemCount: cuentas.length,
                              separatorBuilder: (_, __) => Divider(
                                  height: 1, color: Colors.grey.shade200),
                              itemBuilder: (context, idx) {
                                final cta = Map.from(cuentas[idx]);
                                final idCta = (cta['id'] ?? '').toString();
                                final nombre =
                                    (cta['nombre'] ?? 'Cuenta').toString();
                                final ing = _toDouble(cta['ingresos']);
                                final egr = _toDouble(cta['egresos']);
                                final neto = _toDouble(cta['saldoFinal']);
                                final movs =
                                    List.from(cta['movimientos'] ?? []);
                                final fechaApi = _fmtApi.format(_fechaCierre);

                                return InkWell(
                                  onTap: () => _abrirSubModalMovimientos(
                                    cuentaId: idCta.isNotEmpty ? idCta : nombre,
                                    nombreCuenta: nombre,
                                    fechaDesde: fechaApi,
                                    fechaHasta: fechaApi,
                                    tasaRef: tasaDia,
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 12, vertical: 7),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Row(
                                            children: [
                                              Flexible(
                                                child: Text(
                                                  nombre,
                                                  style: const TextStyle(
                                                      fontSize: 11.5,
                                                      fontWeight:
                                                          FontWeight.bold),
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                              ),
                                              const SizedBox(width: 6),
                                              Container(
                                                padding:
                                                    const EdgeInsets.symmetric(
                                                        horizontal: 5,
                                                        vertical: 1),
                                                decoration: BoxDecoration(
                                                  color: Colors.grey.shade100,
                                                  borderRadius:
                                                      BorderRadius.circular(3),
                                                  border: Border.all(
                                                      color:
                                                          Colors.grey.shade300),
                                                ),
                                                child: Text(
                                                  "${movs.length}",
                                                  style: TextStyle(
                                                      fontSize: 9.5,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                      color:
                                                          Colors.grey.shade700),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            ing > 0
                                                ? "+${_fmt.format(ing)} Bs"
                                                : "0,00 Bs",
                                            "\$ ${_fmt.format(tasaDia > 0 ? ing / tasaDia : 0)}",
                                            colorBs: ing > 0
                                                ? Colors.green.shade700
                                                : Colors.grey.shade500,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            egr > 0
                                                ? "-${_fmt.format(egr)} Bs"
                                                : "0,00 Bs",
                                            "\$ ${_fmt.format(tasaDia > 0 ? egr / tasaDia : 0)}",
                                            colorBs: egr > 0
                                                ? Colors.red.shade700
                                                : Colors.grey.shade500,
                                          ),
                                        ),
                                        Expanded(
                                          flex: 3,
                                          child: _buildCeldaDual(
                                            "${_fmt.format(neto)} Bs",
                                            "≈ \$ ${_fmt.format(tasaDia > 0 ? neto / tasaDia : 0)}",
                                            colorBs: neto >= 0
                                                ? _azulHeader
                                                : Colors.red.shade800,
                                            negrita: true,
                                          ),
                                        ),
                                        SizedBox(
                                          width: 28,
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
  // PESTAÑA 2: DIARIO POR CUENTA (obtenerResumenDiarioPorCuenta)
  // ==========================================================================

  Widget _buildTabDiarioPorCuenta() {
    final tasaBCV = _toDouble(_dataDiarioCta?['tasaBCV']) > 0
        ? _toDouble(_dataDiarioCta?['tasaBCV'])
        : widget.tasaUSD;
    final tasaUSDT = _toDouble(_dataDiarioCta?['tasaUSDT']) > 0
        ? _toDouble(_dataDiarioCta?['tasaUSDT'])
        : widget.tasaUSDT;

    final totalVentasBs = _toDouble(_dataDiarioCta?['totalVentasBs']);
    final totalVentasUsdRaw = _toDouble(_dataDiarioCta?['totalVentasUsd']);
    final totalVentasUsd = totalVentasUsdRaw > 0
        ? totalVentasUsdRaw
        : (tasaBCV > 0 ? totalVentasBs / tasaBCV : 0.0);

    final totalEntradasBs = _toDouble(_dataDiarioCta?['totalEntradasBs']);
    final totalSalidasBs = _toDouble(_dataDiarioCta?['totalSalidasBs']);
    final flujoNetoBs = totalEntradasBs - totalSalidasBs;
    final cuentas = List.from(_dataDiarioCta?['cuentas'] ?? []);

    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _buildBotonFecha(_fechaDiarioCta, () async {
                final f = await _seleccionarFecha(_fechaDiarioCta);
                if (f is DateTime) {
                  setState(() => _fechaDiarioCta = f);
                  _cargarDiarioPorCuenta();
                }
              }),
              const SizedBox(width: 8),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed: _cargandoDiarioCta ? null : _cargarDiarioPorCuenta,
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
          if (_cargandoDiarioCta)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorDiarioCta != null)
            Expanded(
              child: Center(
                child: Text(_errorDiarioCta!,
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
                                final cta = Map.from(cuentas[idx]);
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
                                final entradas = _toDouble(cta['entradas'] ??
                                    cta['ingresos'] ??
                                    cta['totalEntradas']);
                                final salidas = _toDouble(cta['salidas'] ??
                                    cta['egresos'] ??
                                    cta['totalSalidas']);
                                final neto = cta.containsKey('neto')
                                    ? _toDouble(cta['neto'])
                                    : (cta.containsKey('variacion')
                                        ? _toDouble(cta['variacion'])
                                        : (entradas - salidas));
                                final saldoFin = cta.containsKey('saldoFinal')
                                    ? _toDouble(cta['saldoFinal'])
                                    : (cta.containsKey('saldo')
                                        ? _toDouble(cta['saldo'])
                                        : (saldoIni + entradas - salidas));

                                final cantMovs = cta['movimientos'] is List
                                    ? (cta['movimientos'] as List).length
                                    : (_toDouble(cta['cantidad'] ??
                                            cta['operaciones']))
                                        .toInt();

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

                                final fechaApi =
                                    _fmtApi.format(_fechaDiarioCta);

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
                                          child: Row(
                                            children: [
                                              Flexible(
                                                child: Text(
                                                  nombre,
                                                  style: const TextStyle(
                                                      fontSize: 11,
                                                      fontWeight:
                                                          FontWeight.bold),
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                              ),
                                              if (cantMovs > 0) ...[
                                                const SizedBox(width: 5),
                                                Container(
                                                  padding: const EdgeInsets
                                                      .symmetric(
                                                      horizontal: 5,
                                                      vertical: 1),
                                                  decoration: BoxDecoration(
                                                    color: Colors.grey.shade100,
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                            3),
                                                    border: Border.all(
                                                        color: Colors
                                                            .grey.shade300),
                                                  ),
                                                  child: Text(
                                                    "$cantMovs",
                                                    style: TextStyle(
                                                        fontSize: 9,
                                                        fontWeight:
                                                            FontWeight.w600,
                                                        color: Colors
                                                            .grey.shade700),
                                                  ),
                                                ),
                                              ],
                                            ],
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
  // PESTAÑA 3: ESTADO FINANCIERO (TABLA COMPACTA CON REFERENCIAL EN $)
  // ==========================================================================

  Widget _buildTabEstadoFinanciero() {
    final tasasMap = Map.from(_dataEF?['tasas'] ?? {});
    final tasaIni = _toDouble(tasasMap['inicial']) > 0
        ? _toDouble(tasasMap['inicial'])
        : widget.tasaUSD;
    final tasaFin = _toDouble(tasasMap['final']) > 0
        ? _toDouble(tasasMap['final'])
        : widget.tasaUSD;

    final globalMap = Map.from(_dataEF?['resumenGlobal'] ?? {});
    final ingGlobal = _toDouble(globalMap['ingresosBs']);
    final egrGlobal = _toDouble(globalMap['egresosBs']);
    final comGlobal = _toDouble(globalMap['comisionesBs']);
    final devGlobalUsd = _toDouble(globalMap['devaluacionUsd']);
    final cuentas = List.from(_dataEF?['cuentas'] ?? []);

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
              _buildBotonFecha(_fechaDesdeEF, () async {
                final f = await _seleccionarFecha(_fechaDesdeEF);
                if (f is DateTime) setState(() => _fechaDesdeEF = f);
              }),
              const SizedBox(width: 8),
              const Text("Hasta:",
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
              const SizedBox(width: 6),
              _buildBotonFecha(_fechaHastaEF, () async {
                final f = await _seleccionarFecha(_fechaHastaEF);
                if (f is DateTime) setState(() => _fechaHastaEF = f);
              }),
              const SizedBox(width: 8),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed: _cargandoEF ? null : _cargarEstadoFinanciero,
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
                "BCV Inicio: ${tasaIni.toStringAsFixed(2)}  |  Cierre: ${tasaFin.toStringAsFixed(2)}",
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: Colors.grey.shade700),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (_cargandoEF)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorEF != null)
            Expanded(
              child: Center(
                child: Text(_errorEF!,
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
                      "${_fmt.format(ingGlobal)} Bs",
                      "≈ \$ ${_fmt.format(tasaFin > 0 ? ingGlobal / tasaFin : 0)}",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Egresos del Período",
                      "${_fmt.format(egrGlobal)} Bs",
                      "≈ \$ ${_fmt.format(tasaFin > 0 ? egrGlobal / tasaFin : 0)}",
                      Colors.red.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Comisiones Bancarias",
                      "${_fmt.format(comGlobal)} Bs",
                      "≈ \$ ${_fmt.format(tasaFin > 0 ? comGlobal / tasaFin : 0)}",
                      Colors.orange.shade800,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Efecto Cambiario (BCV)",
                      "${devGlobalUsd >= 0 ? '+' : ''}\$ ${_fmt.format(devGlobalUsd)}",
                      devGlobalUsd < 0
                          ? "Pérdida por devaluación"
                          : "Variación neta en divisas",
                      devGlobalUsd < 0
                          ? Colors.red.shade800
                          : Colors.green.shade700,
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
                                  child: Text("INGRESOS (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 3,
                                  child: Text("EGRESOS (BS / \$)",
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
                                final cta = Map.from(cuentas[idx]);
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
                                    fechaDesde: _fmtApi.format(_fechaDesdeEF),
                                    fechaHasta: _fmtApi.format(_fechaHastaEF),
                                    tasaRef: tasaFin,
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10, vertical: 7),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          flex: 3,
                                          child: Row(
                                            children: [
                                              Flexible(
                                                child: Text(
                                                  nombre,
                                                  style: const TextStyle(
                                                      fontSize: 11,
                                                      fontWeight:
                                                          FontWeight.bold),
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                              ),
                                              const SizedBox(width: 4),
                                              Text(
                                                idCta,
                                                style: TextStyle(
                                                    fontSize: 9,
                                                    color:
                                                        Colors.grey.shade500),
                                              ),
                                            ],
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
  // PESTAÑA 4: NÓMINA (TABLA COMPACTA CON REFERENCIAL EN $)
  // ==========================================================================

  Widget _buildTabNomina() {
    final query = _busquedaNomCtrl.text.trim().toUpperCase();
    final filtrados = _pagosNomina.where((item) {
      final m = Map.from(item);
      final tipo = (m['tipo'] ?? '').toString().toUpperCase();
      final concepto = _limpiarConcepto(m['concepto']).toUpperCase();
      if (_filtroTipoNom == 'NOMINA' && tipo.contains('LIQUIDACION')) {
        return false;
      }
      if (_filtroTipoNom == 'LIQUIDACION' && !tipo.contains('LIQUIDACION')) {
        return false;
      }
      if (query.isNotEmpty && !concepto.contains(query)) return false;
      return true;
    }).toList();

    double totalPagadoBs = 0;
    double totalPagadoUsd = 0;
    for (final item in filtrados) {
      final m = Map.from(item);
      final netoBs = _toDouble(m['montoNeto']) > 0
          ? _toDouble(m['montoNeto'])
          : _toDouble(m['monto']);
      final tasa = _toDouble(m['tasaUsd']) > 0
          ? _toDouble(m['tasaUsd'])
          : widget.tasaUSD;
      totalPagadoBs += netoBs;
      if (tasa > 0) totalPagadoUsd += netoBs / tasa;
    }

    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _buildBotonFecha(_fechaDesdeNom, () async {
                final f = await _seleccionarFecha(_fechaDesdeNom);
                if (f is DateTime) setState(() => _fechaDesdeNom = f);
              }),
              const SizedBox(width: 6),
              _buildBotonFecha(_fechaHastaNom, () async {
                final f = await _seleccionarFecha(_fechaHastaNom);
                if (f is DateTime) setState(() => _fechaHastaNom = f);
              }),
              const SizedBox(width: 8),
              SizedBox(
                width: 210,
                height: 30,
                child: TextField(
                  controller: _busquedaNomCtrl,
                  onChanged: (_) => setState(() {}),
                  style: const TextStyle(fontSize: 11),
                  decoration: InputDecoration(
                    hintText: "Buscar trabajador o cédula...",
                    prefixIcon: const Icon(Icons.search, size: 15),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                    border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(5)),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              _buildChipFiltroNom('TODOS', 'Todos'),
              const SizedBox(width: 4),
              _buildChipFiltroNom('NOMINA', 'Semanales'),
              const SizedBox(width: 4),
              _buildChipFiltroNom('LIQUIDACION', 'Liquidaciones'),
              const Spacer(),
              SizedBox(
                height: 30,
                child: ElevatedButton.icon(
                  onPressed: _cargandoNom ? null : _cargarNomina,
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
          if (_cargandoNom)
            const Expanded(child: Center(child: CircularProgressIndicator()))
          else if (_errorNom != null)
            Expanded(
              child: Center(
                child: Text(_errorNom!,
                    style: const TextStyle(color: Colors.red, fontSize: 12)),
              ),
            )
          else ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _buildMetricaPlano(
                      "Total Desembolsado en Nómina",
                      "${_fmt.format(totalPagadoBs)} Bs",
                      "Período seleccionado",
                      _azulHeader,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Equivalente Referencial (BCV)",
                      "\$ ${_fmt.format(totalPagadoUsd)}",
                      "Calculado a tasa de cada pago",
                      Colors.green.shade700,
                    ),
                  ),
                  Container(width: 1, height: 30, color: Colors.grey.shade300),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildMetricaPlano(
                      "Registros de Pago",
                      "${filtrados.length}",
                      "Pagos y liquidaciones",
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
                        "No se encontraron pagos de nómina en este rango.",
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
                                  child:
                                      Text("TIPO", style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 4,
                                  child: Text("TRABAJADOR / CONCEPTO",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 2,
                                  child: Text("FECHA / CUENTA",
                                      style: _estiloHeaderTabla()),
                                ),
                                Expanded(
                                  flex: 2,
                                  child: Text("PAGADO (BS / \$)",
                                      textAlign: TextAlign.right,
                                      style: _estiloHeaderTabla()),
                                ),
                                const SizedBox(width: 84),
                              ],
                            ),
                          ),
                          Expanded(
                            child: ListView.separated(
                              itemCount: filtrados.length,
                              separatorBuilder: (_, __) => Divider(
                                  height: 1, color: Colors.grey.shade200),
                              itemBuilder: (context, idx) {
                                final m = Map.from(filtrados[idx]);
                                final idTx = (m['idTx'] ?? '').toString();
                                final fecha = (m['fecha'] ?? '').toString();
                                final tipo =
                                    (m['tipo'] ?? '').toString().toUpperCase();
                                final esLiq = tipo.contains('LIQUIDACION');
                                final concepto = _limpiarConcepto(m['concepto'])
                                    .split('|')
                                    .first
                                    .trim();
                                final cuenta = (m['origen'] ?? '').toString();
                                final netoBs = _toDouble(m['montoNeto']) > 0
                                    ? _toDouble(m['montoNeto'])
                                    : _toDouble(m['monto']);
                                final tasa = _toDouble(m['tasaUsd']) > 0
                                    ? _toDouble(m['tasaUsd'])
                                    : widget.tasaUSD;
                                final equivUsd = tasa > 0 ? netoBs / tasa : 0.0;

                                return Padding(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 10, vertical: 6),
                                  child: Row(
                                    children: [
                                      SizedBox(
                                        width: 82,
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 6, vertical: 2),
                                          decoration: BoxDecoration(
                                            color: esLiq
                                                ? Colors.orange.shade50
                                                : Colors.blue.shade50,
                                            borderRadius:
                                                BorderRadius.circular(4),
                                            border: Border.all(
                                              color: esLiq
                                                  ? Colors.orange.shade300
                                                  : Colors.blue.shade200,
                                            ),
                                          ),
                                          child: Text(
                                            esLiq ? "LIQUIDACIÓN" : "NÓMINA",
                                            textAlign: TextAlign.center,
                                            style: TextStyle(
                                              fontSize: 9,
                                              fontWeight: FontWeight.bold,
                                              color: esLiq
                                                  ? Colors.orange.shade900
                                                  : _azulHeader,
                                            ),
                                          ),
                                        ),
                                      ),
                                      Expanded(
                                        flex: 4,
                                        child: Text(
                                          concepto,
                                          style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.bold),
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                      Expanded(
                                        flex: 2,
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              fecha,
                                              style: const TextStyle(
                                                  fontSize: 10.5,
                                                  fontWeight: FontWeight.w600),
                                            ),
                                            Text(
                                              cuenta,
                                              style: TextStyle(
                                                  fontSize: 9.5,
                                                  color: Colors.grey.shade600),
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ],
                                        ),
                                      ),
                                      Expanded(
                                        flex: 2,
                                        child: _buildCeldaDual(
                                          "${_fmt.format(netoBs)} Bs",
                                          "≈ \$ ${_fmt.format(equivUsd)}",
                                          colorBs: Colors.black87,
                                          negrita: true,
                                        ),
                                      ),
                                      const SizedBox(width: 10),
                                      SizedBox(
                                        width: 74,
                                        height: 28,
                                        child: OutlinedButton.icon(
                                          onPressed: () => _abrirSubModalRecibo(
                                              idTx: idTx, fallback: m),
                                          icon: const Icon(
                                              Icons.receipt_outlined,
                                              size: 13),
                                          label: const Text("Recibo",
                                              style: TextStyle(fontSize: 10.5)),
                                          style: OutlinedButton.styleFrom(
                                            foregroundColor: _azulHeader,
                                            side: BorderSide(
                                                color: Colors.blue.shade200),
                                            padding: const EdgeInsets.symmetric(
                                                horizontal: 6),
                                          ),
                                        ),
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

  Widget _buildChipFiltroNom(String valor, String etiqueta) {
    final activo = _filtroTipoNom == valor;
    return InkWell(
      onTap: () => setState(() => _filtroTipoNom = valor),
      borderRadius: BorderRadius.circular(5),
      child: Container(
        height: 30,
        padding: const EdgeInsets.symmetric(horizontal: 10),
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
  // SUB-MODAL 1: ESTADO DE CUENTA DETALLADO (CON REFERENCIAL EN $)
  // ==========================================================================

  void _abrirSubModalMovimientos({
    required String cuentaId,
    required String nombreCuenta,
    required String fechaDesde,
    required String fechaHasta,
    required double tasaRef,
  }) {
    String filtroTipo = 'TODOS';
    final tasa = tasaRef > 0 ? tasaRef : widget.tasaUSD;
    final futureEstadoCuenta = _getApi('obtenerEstadoCuenta', {
      'cuentaId': cuentaId,
      'fechaDesde': fechaDesde,
      'fechaHasta': fechaHasta,
    });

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
                              : (f == 'INGRESO' ? 'Ingresos' : 'Egresos');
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

                        final data = Map.from(raw);
                        final sIni = _toDouble(data['saldoInicial']);
                        final tIng = _toDouble(data['totalIngresos']);
                        final tEgr = _toDouble(data['totalEgresos']);
                        final sFin = _toDouble(data['saldoFinal']);

                        final rawLista = List.from(data['movimientos'] ?? []);
                        final listaFiltrada = rawLista.where((item) {
                          final m = Map.from(item);
                          if (filtroTipo == 'TODOS') return true;
                          final signo = (m['signo'] ?? '').toString();
                          final esIng =
                              signo == '+' || _toDouble(m['efectivo']) > 0;
                          return filtroTipo == 'INGRESO' ? esIng : !esIng;
                        }).toList();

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
                                    "Inicial",
                                    "${_fmt.format(sIni)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? sIni / tasa : 0)}",
                                  ),
                                  _buildMiniDatoDual(
                                    "Ingresos",
                                    "+${_fmt.format(tIng)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? tIng / tasa : 0)}",
                                    color: Colors.green.shade700,
                                  ),
                                  _buildMiniDatoDual(
                                    "Egresos",
                                    "-${_fmt.format(tEgr)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? tEgr / tasa : 0)}",
                                    color: Colors.red.shade700,
                                  ),
                                  _buildMiniDatoDual(
                                    "Final",
                                    "${_fmt.format(sFin)} Bs",
                                    "\$ ${_fmt.format(tasa > 0 ? sFin / tasa : 0)}",
                                    color: _azulHeader,
                                  ),
                                ],
                              ),
                            ),
                            Expanded(
                              child: listaFiltrada.isEmpty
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
                                      itemCount: listaFiltrada.length,
                                      separatorBuilder: (_, __) =>
                                          const Divider(height: 1),
                                      itemBuilder: (context, i) {
                                        final m = Map.from(listaFiltrada[i]);
                                        final signo =
                                            (m['signo'] ?? '').toString();
                                        final esIng = signo == '+' ||
                                            _toDouble(m['efectivo']) > 0;
                                        final montoAbs =
                                            _toDouble(m['efectivo']).abs() > 0
                                                ? _toDouble(m['efectivo']).abs()
                                                : _toDouble(m['monto']);
                                        final saldoCorr =
                                            _toDouble(m['saldoCorriente']);
                                        final conceptoLimpio =
                                            _limpiarConcepto(m['concepto']);

                                        return Padding(
                                          padding: const EdgeInsets.symmetric(
                                              vertical: 6, horizontal: 4),
                                          child: Row(
                                            children: [
                                              SizedBox(
                                                width: 72,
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
                                                      conceptoLimpio,
                                                      style: const TextStyle(
                                                          fontSize: 11,
                                                          fontWeight:
                                                              FontWeight.w600),
                                                      maxLines: 2,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                    ),
                                                    Text(
                                                      "${m['tipo'] ?? ''}",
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
                                                    "${esIng ? '+' : '-'}${_fmt.format(montoAbs)} Bs  (≈ \$${_fmt.format(tasa > 0 ? montoAbs / tasa : 0)})",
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
                                                    "Saldo: ${_fmt.format(saldoCorr)} Bs  (\$ ${_fmt.format(tasa > 0 ? saldoCorr / tasa : 0)})",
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
                      final netoFb = _toDouble(fallback['montoNeto']) > 0
                          ? _toDouble(fallback['montoNeto'])
                          : _toDouble(fallback['monto']);
                      final tasaFb = _toDouble(fallback['tasaUsd']) > 0
                          ? _toDouble(fallback['tasaUsd'])
                          : widget.tasaUSD;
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
                              "Monto Neto: ${_fmt.format(netoFb)} Bs  (≈ \$ ${_fmt.format(tasaFb > 0 ? netoFb / tasaFb : 0)})",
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
