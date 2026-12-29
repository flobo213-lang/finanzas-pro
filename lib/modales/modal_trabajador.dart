import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../servicios/api_service.dart';

class ModalTrabajador extends StatefulWidget {
  final double tasaUSD;
  final double tasaUSDT;

  const ModalTrabajador({
    super.key,
    required this.tasaUSD,
    required this.tasaUSDT,
  });

  @override
  State<ModalTrabajador> createState() => _ModalTrabajadorState();
}

const Color _azulApp = Color(0xFF0D47A1);
const Color _oroApp = Color(0xFFB45309);
const Color _oroHeader = Color(0xFFFBBF24);
const Color _verdeApp = Color(0xFF059669);
const Color _bgOscuro = Color(0xFFF1F5F9);
const Color _superficieCard = Color(0xFFFFFFFF);
const Color _bordeSutil = Color(0xFFCBD5E1);

const Color _txtPrimario = Color(0xFF0F172A);
const Color _txtSecundario = Color(0xFF475569);
const Color _txtSuave = Color(0xFF64748B);
const Color _rojoApp = Color(0xFFDC2626);

class _ModalTrabajadorState extends State<ModalTrabajador> {
  final NumberFormat _fmt =
      NumberFormat.currency(locale: 'es_VE', symbol: '', decimalDigits: 2);

  final TextEditingController _cedulaCtrl = TextEditingController();
  final FocusNode _cedulaFocusNode = FocusNode();
  final TextEditingController _tasaEspecialCtrl = TextEditingController();
  final TextEditingController _montoCtrl = TextEditingController();
  final TextEditingController _descuentoDeudaCtrl =
      TextEditingController(text: "0.00");
  final TextEditingController _montoFuenteTmpCtrl = TextEditingController();
  final TextEditingController _nuevoCedulaCtrl = TextEditingController();
  final TextEditingController _nuevoNombreCtrl = TextEditingController();
  final TextEditingController _nuevoCargoCtrl = TextEditingController();
  final TextEditingController _nuevoSueldoCtrl = TextEditingController();
  final TextEditingController _descuentoFaltasCtrl =
      TextEditingController(text: "0.00");
  final TextEditingController _diasSemanaCtrl =
      TextEditingController(text: "7");
  final TextEditingController _diasUtilAnualCtrl =
      TextEditingController(text: "30");
  final TextEditingController _adicionalMontoCtrl = TextEditingController();
  final TextEditingController _descuentoAdelantosCtrl =
      TextEditingController(text: "0.00");
  final TextEditingController _retenidoPrestacionesCtrl =
      TextEditingController(text: "0.00");

  bool _incluirSemanaEnLiquidacion = true;
  bool _soloPrestacionesRestantes = false;
  DateTime _fechaCorteReferencia = DateTime.now();

  bool _aplicarDescuentoAdelantos = false;
  String _monedaDescuentoAdelantos = "USD";

  bool _aplicarRetencionPrestaciones = false;
  double _remanentePrestacionesUsd = 0.0;

  bool _aplicarDescuentoFaltas = false;
  String _monedaDescuentoFaltas = "USD";

  String _cuentaFuenteTmp = "Caja Efectivo Bs";
  String _metodoFuenteTmp = "EFECTIVO";
  final List<String> _metodosFuente = [
    "EFECTIVO",
    "PAGO_MOVIL",
    "TRANSFERENCIA",
    "PUNTO_VENTA",
    "USDT",
  ];

  String _monedaDescuento = "USD";
  String _categoriaAdicionalTmp = "Transporte";
  String _fuenteTasa = "BCV";
  String _origenFondos = "ACUMULADO";

  bool _cargando = false;
  bool _procesando = false;
  bool _cambiandoEstado = false;
  bool _aplicarDescuentoDeuda = false;
  bool _cargandoHistorial = false;
  bool _cargandoRecibos = false;

  bool _modoColaActivo = false;
  bool _cargandoCola = false;
  List<dynamic> _colaNomina = [];
  int _indiceCola = -1;
  DateTime _fechaRefSemana = DateTime.now();
  String _periodoSemana = "";
  String _rangoSemanaTexto = "";
  bool _yaPagadoEnPeriodo = false;
  String _infoPagoExistente = "";
  String? _idempKeyPendiente;

  String _metodoPrest = "mensual_5";
  double _salarioDiario = 0.0;
  double _salarioIntegral = 0.0;
  double _factorIntegral = 1.0;
  double _diasPrestaciones = 0.0;
  double _diasVacaciones = 0.0;
  double _diasUtilidades = 0.0;
  double _diasSemanaAplicados = 7.0;
  double _totalDiasBeneficios = 0.0;
  String _metodoAplicado = "mensual_5";

  final List<Map<String, dynamic>> _adicionales = [];
  final List<String> _categoriasAdicional = [
    "Transporte",
    "Incentivo",
    "Comisión",
    "Viático",
    "Otro",
  ];
  double _totalAdicionalesUSD = 0.0;

  List<dynamic> _historialPrestamos = [];
  List<dynamic> _historialRecibos = [];

  bool _encontrado = false;
  bool _trabajadorInactivo = false;
  String _nombreTrabajador = "";
  String _cedulaReal = "";
  double _sueldoBase = 0.0;
  double _ayudaFamiliar = 0.0;
  double _bonoAlimenticio = 0.0;
  double _deudaPendiente = 0.0;
  String _fechaIngresoStr = "";
  DateTime _fechaEgresoSeleccionada = DateTime.now();

  int _anosTrabajados = 0;
  int _mesesTrabajados = 0;
  int _diasTrabajados = 0;

  double _detallePrestacionesBruto = 0.0;
  double _detallePrestaciones = 0.0;
  double _detalleVacaciones = 0.0;
  double _detalleUtilidades = 0.0;
  double _detalleSemana = 0.0;
  double _detalleAyudaFamiliar = 0.0;
  double _detalleBonoAlimenticio = 0.0;
  double _detalleComision = 0.0;

  double _totalSalarial = 0.0;
  double _totalNoSalarial = 0.0;
  double _totalDivisasCalculado = 0.0;
  double _montoNetoDivisas = 0.0;

  String _tipoOperacion = "Abono / Pago de Nómina";
  final String _modalidadBonoAlimenticio = "Efectivo";

  final List<String> _tiposOperacion = [
    "Abono / Pago de Nómina",
    "Adelanto de Prest. Soc. + Beneficios",
    "Anticipo / Corte de Antigüedad (LOTTT)",
    "Liquidación / Finiquito",
  ];

  final List<Map<String, dynamic>> _fuentesPago = [];

  final List<String> _cuentasBancos = [
    "Caja Efectivo Bs",
    "Efectivo USD",
    "BBVA",
    "Bancamiga",
    "BNC",
    "BDV",
    "Banesco",
    "USDT",
  ];

  @override
  void initState() {
    super.initState();
    _tasaEspecialCtrl.text = widget.tasaUSD.toStringAsFixed(2);
    _actualizarPeriodoSemana(_fechaRefSemana);
  }

  @override
  void dispose() {
    _cedulaCtrl.dispose();
    _cedulaFocusNode.dispose();
    _tasaEspecialCtrl.dispose();
    _montoCtrl.dispose();
    _descuentoDeudaCtrl.dispose();
    _montoFuenteTmpCtrl.dispose();
    _nuevoCedulaCtrl.dispose();
    _nuevoNombreCtrl.dispose();
    _nuevoCargoCtrl.dispose();
    _nuevoSueldoCtrl.dispose();
    _descuentoFaltasCtrl.dispose();
    _diasSemanaCtrl.dispose();
    _diasUtilAnualCtrl.dispose();
    _adicionalMontoCtrl.dispose();
    _descuentoAdelantosCtrl.dispose();
    _retenidoPrestacionesCtrl.dispose();
    super.dispose();
  }

  void _actualizarPeriodoSemana(DateTime ref) {
    final d = DateTime(ref.year, ref.month, ref.day);
    final jueves = d.add(Duration(days: 4 - d.weekday));
    final primeroEnero = DateTime(jueves.year, 1, 1);
    final numSemana = (jueves.difference(primeroEnero).inDays ~/ 7) + 1;
    final lunes = d.subtract(Duration(days: d.weekday - 1));
    final domingo = lunes.add(const Duration(days: 6));

    _fechaRefSemana = d;
    _periodoSemana = '${jueves.year}-W${numSemana.toString().padLeft(2, '0')}';
    _rangoSemanaTexto =
        '${DateFormat('dd/MM').format(lunes)} al ${DateFormat('dd/MM/yyyy').format(domingo)}';
  }

  String _soloDigitos(String raw) => raw.replaceAll(RegExp(r'[^0-9]'), '');

  DateTime? _parseFechaFlex(String raw) {
    final s = raw.trim();
    if (s.isEmpty) return null;
    final iso = RegExp(r'^(\d{4})-(\d{1,2})-(\d{1,2})').firstMatch(s);
    if (iso != null) {
      return DateTime(
        int.parse(iso.group(1)!),
        int.parse(iso.group(2)!),
        int.parse(iso.group(3)!),
        12,
      );
    }
    final dmy = RegExp(r'^(\d{1,2})[/-](\d{1,2})[/-](\d{4})').firstMatch(s);
    if (dmy != null) {
      return DateTime(
        int.parse(dmy.group(3)!),
        int.parse(dmy.group(2)!),
        int.parse(dmy.group(1)!),
        12,
      );
    }
    return DateTime.tryParse(s);
  }

  bool get _esAnticipoAntiguedad =>
      _tipoOperacion == "Anticipo / Corte de Antigüedad (LOTTT)";

  bool get _esPagoNomina => _tipoOperacion == "Abono / Pago de Nómina";

  bool get _esConBeneficios => !_esPagoNomina;

  bool _esMontoActivo(double v) => v.abs() >= 0.005;

  String _generarIdempKey() {
    final ced = _soloDigitos(_cedulaReal);
    if (_esPagoNomina) {
      return "NOM-$_periodoSemana-$ced";
    }
    if (_tipoOperacion == "Liquidación / Finiquito") {
      final fe = DateFormat('yyyyMMdd').format(_fechaEgresoSeleccionada);
      return "LIQ-$ced-$fe";
    }
    if (_esAnticipoAntiguedad) {
      final fc = DateFormat('yyyyMMdd').format(_fechaCorteReferencia);
      return "COR-$ced-$fc";
    }
    _idempKeyPendiente ??= "ADE-$ced-${DateTime.now().millisecondsSinceEpoch}";
    return _idempKeyPendiente!;
  }

  void _limpiarEstadoOperacion() {
    _fuentesPago.clear();
    _montoFuenteTmpCtrl.clear();
    _aplicarDescuentoDeuda = false;
    _monedaDescuento = "USD";
    _aplicarDescuentoFaltas = false;
    _monedaDescuentoFaltas = "USD";
    _descuentoFaltasCtrl.text = "0.00";
    _diasSemanaCtrl.text = "7";
    _idempKeyPendiente = null;
    _incluirSemanaEnLiquidacion = true;
    _fechaCorteReferencia = DateTime.now();
    _aplicarDescuentoAdelantos = false;
    _monedaDescuentoAdelantos = "USD";
    _descuentoAdelantosCtrl.text = "0.00";
    _remanentePrestacionesUsd = 0.0;
    _aplicarRetencionPrestaciones = false;
    _retenidoPrestacionesCtrl.text = "0.00";
  }

  void _prepararSiguienteTrabajador() {
    if (_modoColaActivo && _colaNomina.isNotEmpty) {
      final sigIdx = _buscarSiguientePendiente(despuesDe: _indiceCola);
      if (sigIdx != -1) {
        _cargarTrabajadorDeCola(sigIdx);
        return;
      }
      final pagados = _colaNomina.where((e) => e['yaPagado'] == true).length;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            "Nómina $_periodoSemana completada ($pagados/${_colaNomina.length} pagados)",
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
          ),
        ),
      );
    }

    setState(() {
      _cedulaCtrl.clear();
      _cedulaReal = "";
      _encontrado = false;
      _trabajadorInactivo = false;
      _yaPagadoEnPeriodo = false;
      _soloPrestacionesRestantes = false;
      _infoPagoExistente = "";
      _nombreTrabajador = "";
      _sueldoBase = 0.0;
      _ayudaFamiliar = 0.0;
      _bonoAlimenticio = 0.0;
      _deudaPendiente = 0.0;
      _fechaIngresoStr = "";
      _anosTrabajados = 0;
      _mesesTrabajados = 0;
      _diasTrabajados = 0;
      _detallePrestacionesBruto = 0.0;
      _detallePrestaciones = 0.0;
      _detalleVacaciones = 0.0;
      _detalleUtilidades = 0.0;
      _detalleSemana = 0.0;
      _detalleAyudaFamiliar = 0.0;
      _detalleBonoAlimenticio = 0.0;
      _detalleComision = 0.0;
      _totalSalarial = 0.0;
      _totalNoSalarial = 0.0;
      _totalDivisasCalculado = 0.0;
      _montoNetoDivisas = 0.0;
      _salarioDiario = 0.0;
      _salarioIntegral = 0.0;
      _diasPrestaciones = 0.0;
      _diasVacaciones = 0.0;
      _diasUtilidades = 0.0;
      _totalDiasBeneficios = 0.0;
      _tipoOperacion = "Abono / Pago de Nómina";
      _metodoPrest = "mensual_5";
      _historialPrestamos.clear();
      _historialRecibos.clear();
      _adicionales.clear();
      _totalAdicionalesUSD = 0.0;
      _descuentoDeudaCtrl.text = "0.00";
      _montoCtrl.clear();
      _limpiarEstadoOperacion();
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _cedulaFocusNode.requestFocus();
    });
  }

  int _buscarSiguientePendiente({int despuesDe = -1}) {
    if (_colaNomina.isEmpty) return -1;
    for (int i = despuesDe + 1; i < _colaNomina.length; i++) {
      if (_colaNomina[i]['yaPagado'] != true) return i;
    }
    for (int i = 0; i <= despuesDe && i < _colaNomina.length; i++) {
      if (_colaNomina[i]['yaPagado'] != true) return i;
    }
    return -1;
  }

  Future<void> _iniciarColaNomina({DateTime? nuevaFechaRef}) async {
    if (nuevaFechaRef != null) _actualizarPeriodoSemana(nuevaFechaRef);
    setState(() => _cargandoCola = true);
    try {
      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerColaNomina",
        {"periodoSemana": _periodoSemana},
      );
      if (!mounted) return;
      if (res['status'] != 'SUCCESS' && res['exito'] != true) {
        setState(() => _cargandoCola = false);
        _snack(res['mensaje']?.toString() ?? "No se pudo cargar la cola.",
            error: true);
        return;
      }
      final listaRaw = res['trabajadores'] is List
          ? List<dynamic>.from(res['trabajadores'] as List)
          : <dynamic>[];
      final lista = listaRaw
          .whereType<Map>()
          .map((m) => Map<String, dynamic>.from(m))
          .toList();
      setState(() {
        _cargandoCola = false;
        _colaNomina = lista;
        _modoColaActivo = true;
        _indiceCola = -1;
      });
      if (lista.isEmpty) {
        _snack("No hay trabajadores ACTIVOS en NOMINA_PERSONAL.", error: true);
        return;
      }
      final primerPendiente = _buscarSiguientePendiente(despuesDe: -1);
      _cargarTrabajadorDeCola(primerPendiente != -1 ? primerPendiente : 0);
    } catch (e) {
      if (!mounted) return;
      setState(() => _cargandoCola = false);
      _snack("Error al consultar cola: $e", error: true);
    }
  }

  void _cargarTrabajadorDeCola(int idx) {
    if (idx < 0 || idx >= _colaNomina.length) return;
    setState(() {
      _indiceCola = idx;
      _tipoOperacion = "Abono / Pago de Nómina";
      _seleccionarTrabajador(Map<String, dynamic>.from(_colaNomina[idx]));
    });
  }

  void _snack(String msg, {bool error = false}) {
    if (!mounted) return;
    final cs = Theme.of(context).colorScheme;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg, style: const TextStyle(fontSize: 11)),
        backgroundColor: error ? cs.error : cs.primary,
      ),
    );
  }

  double _r2(double v) => (v * 100).roundToDouble() / 100;
  double _mathMax(double a, double b) => a > b ? a : b;

  double _toDouble(dynamic v) {
    if (v == null) return 0.0;
    if (v is num) return v.toDouble();
    return _parseNum(v.toString());
  }

  double _parseNum(String raw) {
    var s = raw.trim().replaceAll(RegExp(r'[Bb][Ss]\.?[Ss]?|\$|\s+'), '');
    if (s.isEmpty) return 0.0;
    final hasDot = s.contains('.');
    final hasComma = s.contains(',');
    if (hasDot && hasComma) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replaceAll('.', '').replaceAll(',', '.');
      } else {
        s = s.replaceAll(',', '');
      }
    } else if (hasComma) {
      final parts = s.split(',');
      s = (parts.length == 2 && parts[1].length <= 2)
          ? s.replaceAll(',', '.')
          : s.replaceAll(',', '');
    } else if (hasDot) {
      final parts = s.split('.');
      if (parts.length > 2) s = s.replaceAll('.', '');
    }
    return double.tryParse(s) ?? 0.0;
  }

  double _tasaActual() {
    final t = _parseNum(_tasaEspecialCtrl.text);
    return t > 0 ? t : widget.tasaUSD;
  }

  double _descDeudaUsd() {
    if (!_aplicarDescuentoDeuda) return 0.0;
    final raw = _parseNum(_descuentoDeudaCtrl.text);
    if (raw <= 0) return 0.0;
    double usd = _monedaDescuento == "Bs"
        ? (_tasaActual() > 0 ? _r2(raw / _tasaActual()) : 0.0)
        : _r2(raw);
    final disponible = _mathMax(0.0, _totalDivisasCalculado - _descFaltasUsd());
    final tope = math.min(_deudaPendiente, disponible);
    if (usd > tope) usd = tope;
    return _r2(usd);
  }

  double _descFaltasUsd() {
    if (!_aplicarDescuentoFaltas) return 0.0;
    final raw = _parseNum(_descuentoFaltasCtrl.text);
    if (raw <= 0) return 0.0;
    if (_monedaDescuentoFaltas == "Bs") {
      return _tasaActual() > 0 ? _r2(raw / _tasaActual()) : 0.0;
    }
    return _r2(raw);
  }

  double _descAdelantosUsd() {
    if (!_aplicarDescuentoAdelantos) return 0.0;
    final raw = _parseNum(_descuentoAdelantosCtrl.text);
    if (raw <= 0) return 0.0;
    if (_monedaDescuentoAdelantos == "Bs") {
      return _tasaActual() > 0 ? _r2(raw / _tasaActual()) : 0.0;
    }
    return _r2(raw);
  }

  double get _descAdelantosAplicadoUsd {
    if (_tipoOperacion == "Liquidación / Finiquito" || _esAnticipoAntiguedad) {
      return _descAdelantosUsd();
    }
    return 0.0;
  }

  double get _retenidoPrestacionesAplicadoUsd {
    if (!_aplicarRetencionPrestaciones) return 0.0;
    final raw = _parseNum(_retenidoPrestacionesCtrl.text);
    return raw > 0 ? _r2(raw) : 0.0;
  }

  double _totalFuentesBs() {
    double total = 0;
    for (final f in _fuentesPago) {
      total += _toDouble(f['monto']);
    }
    return _r2(total);
  }

  double _comisionFuentesBs() {
    double com = 0;
    for (final f in _fuentesPago) {
      if (f['metodo'].toString() != "EFECTIVO") {
        com += _toDouble(f['monto']) * 0.003;
      }
    }
    return _r2(com);
  }

  void _agregarFuente() {
    final tasaActual = _tasaActual();
    if (tasaActual <= 0) return;
    _calcularValores();
    double monto = _parseNum(_montoFuenteTmpCtrl.text);
    final restante =
        _r2(_r2(_montoNetoDivisas * tasaActual) - _totalFuentesBs());
    if (monto <= 0 && restante > 0) monto = restante;
    if (monto <= 0 || monto > restante + 0.01) return;
    setState(() {
      _fuentesPago.add({
        "cuenta": _cuentaFuenteTmp,
        "monto": _r2(monto),
        "metodo": _metodoFuenteTmp,
      });
      _montoFuenteTmpCtrl.clear();
      _calcularValores();
    });
  }

  void _quitarFuente(int index) {
    setState(() {
      _fuentesPago.removeAt(index);
      _calcularValores();
    });
  }

  void _agregarAdicional() {
    final monto = _parseNum(_adicionalMontoCtrl.text);
    if (monto <= 0) return;
    setState(() {
      _adicionales.add({
        "id":
            "adic_${DateTime.now().microsecondsSinceEpoch}_${_adicionales.length}",
        "categoria": _categoriaAdicionalTmp,
        "monto": _r2(monto),
      });
      _adicionalMontoCtrl.clear();
      _calcularValores();
    });
  }

  void _quitarAdicional(int index) {
    setState(() {
      _adicionales.removeAt(index);
      _calcularValores();
    });
  }

  Future<void> _cargarHistorialPrestamos(String cedula) async {
    if (cedula.trim().isEmpty) return;
    setState(() {
      _cargandoHistorial = true;
      _historialPrestamos = [];
    });
    List<dynamic> movimientos = [];
    try {
      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerHistorialPrestamos",
        {"cedula": cedula},
      );
      if (res['historial'] is List) {
        movimientos = List<dynamic>.from(res['historial'] as List);
      }
    } catch (_) {}
    if (!mounted || _soloDigitos(_cedulaReal) != _soloDigitos(cedula)) return;
    setState(() {
      _historialPrestamos = movimientos;
      _cargandoHistorial = false;
    });
  }

  Future<void> _cargarRecibos() async {
    setState(() => _cargandoRecibos = true);
    try {
      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerHistorialRecibos",
        {"tipo": "TODOS", "limite": 25},
      );
      if (!mounted) return;
      final list = res['recibos'] is List
          ? List<dynamic>.from(res['recibos'] as List)
          : <dynamic>[];
      setState(() {
        _historialRecibos = list;
        _cargandoRecibos = false;
      });
      if (!mounted) return;
      String formatoPdf = "80MM";
      showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setLocal) => AlertDialog(
            title: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text("Recibos y Cortes (V246)",
                    style: TextStyle(fontSize: 14)),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: "80MM", label: Text("80mm")),
                    ButtonSegment(value: "A4", label: Text("A4")),
                  ],
                  selected: {formatoPdf},
                  onSelectionChanged: (s) =>
                      setLocal(() => formatoPdf = s.first),
                ),
              ],
            ),
            content: SizedBox(
              width: 520,
              child: _historialRecibos.isEmpty
                  ? const Text("Sin recibos registrados.")
                  : ListView.separated(
                      shrinkWrap: true,
                      itemCount: _historialRecibos.length,
                      separatorBuilder: (_, __) => const Divider(height: 1),
                      itemBuilder: (_, i) {
                        final r = _historialRecibos[i] is Map
                            ? Map<String, dynamic>.from(
                                _historialRecibos[i] as Map)
                            : <String, dynamic>{};
                        return ListTile(
                          dense: true,
                          title: Text("${r['idTx']} · ${r['nombre']}",
                              style: const TextStyle(fontSize: 12)),
                          subtitle: Text(
                              "${r['tipo'] ?? r['tipoHoja']} · ${r['fecha']}",
                              style: const TextStyle(fontSize: 10)),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                  "\$${_fmt.format(_toDouble(r['totalNetoUsd']))}",
                                  style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold)),
                              IconButton(
                                tooltip: "Imprimir ($formatoPdf)",
                                icon: const Icon(Icons.print,
                                    size: 18, color: _azulApp),
                                onPressed: () =>
                                    _imprimirComprobanteDesdeRecibo(
                                  r,
                                  es80mm: formatoPdf == "80MM",
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text("Cerrar"),
              ),
            ],
          ),
        ),
      );
    } catch (e) {
      if (mounted) {
        setState(() => _cargandoRecibos = false);
        _snack("No se pudo cargar recibos: $e", error: true);
      }
    }
  }

  void _recalcularAdicionales() {
    double total = 0;
    for (final ad in _adicionales) {
      total += _toDouble(ad['monto']);
    }
    _totalAdicionalesUSD = _r2(total);
  }

  int _calcularDiasAdicionales142b(int anios) {
    final n = math.min(15, math.max(0, anios - 1));
    final extra = math.max(0, anios - 16) * 30;
    return n * (n + 1) + extra;
  }

  void _calcularValores() {
    if (!_encontrado) return;
    final tasaActual = _tasaActual();
    if (tasaActual <= 0) return;

    final ingreso = _parseFechaFlex(_fechaIngresoStr) ?? DateTime.now();

    final esLiquidacion = _tipoOperacion == "Liquidación / Finiquito";
    final esAnticipoAntiguedad = _esAnticipoAntiguedad;
    final esOperacionConBeneficios = _esConBeneficios;

    final hoy = esLiquidacion
        ? _fechaEgresoSeleccionada
        : (esOperacionConBeneficios ? _fechaCorteReferencia : DateTime.now());

    final d1 = math.min(ingreso.day, 30);
    final d2 = math.min(hoy.day, 30);
    int diasComerciales = (hoy.year - ingreso.year) * 360 +
        (hoy.month - ingreso.month) * 30 +
        (d2 - d1);
    if (diasComerciales < 0) diasComerciales = 0;

    _anosTrabajados = diasComerciales ~/ 360;
    final resto = diasComerciales % 360;
    _mesesTrabajados = resto ~/ 30;
    _diasTrabajados = resto % 30;
    final mesesTotales = diasComerciales / 30.0;

    final sueldoMensualEquiv = _sueldoBase * 4.0;
    _salarioDiario = sueldoMensualEquiv / 30.0;
    final diasVacAnual = math.min(30, 15 + _anosTrabajados).toDouble();
    final diasBonoVacAnual = math.min(30, 15 + _anosTrabajados).toDouble();
    final diasUtilAnualRaw = _parseNum(_diasUtilAnualCtrl.text);
    final diasUtilAnual = diasUtilAnualRaw > 0 ? diasUtilAnualRaw : 30.0;

    final alicuotaBonoVac = (_salarioDiario * diasBonoVacAnual) / 360.0;
    final alicuotaUtil = (_salarioDiario * diasUtilAnual) / 360.0;
    _salarioIntegral = _salarioDiario + alicuotaBonoVac + alicuotaUtil;
    _factorIntegral =
        _salarioDiario > 0 ? (_salarioIntegral / _salarioDiario) : 1.0;

    double diasPrestGarantia = 0.0;
    if (_metodoPrest == "trim_vencido") {
      diasPrestGarantia =
          (_anosTrabajados * 4 + (_mesesTrabajados ~/ 3)) * 15.0;
    } else if (_metodoPrest == "trim_iniciado") {
      final mesesIniciados = _anosTrabajados * 12 +
          _mesesTrabajados +
          (_diasTrabajados > 0 ? 1 : 0);
      diasPrestGarantia = mesesIniciados < 3
          ? mesesIniciados * 5.0
          : ((mesesIniciados + 2) ~/ 3) * 15.0;
    } else {
      diasPrestGarantia = mesesTotales * 5.0;
    }

    final diasAdic142b = _calcularDiasAdicionales142b(_anosTrabajados);
    final diasGarantiaTotal = diasPrestGarantia + diasAdic142b;
    final fraccionMayor6 =
        _mesesTrabajados > 6 || (_mesesTrabajados == 6 && _diasTrabajados > 0);
    final diasRetro142c = (_anosTrabajados + (fraccionMayor6 ? 1 : 0)) * 30.0;
    final diasPrestFinal = math.max(diasGarantiaTotal, diasRetro142c);
    _metodoAplicado =
        diasRetro142c > diasGarantiaTotal ? "retroactivo_142c" : _metodoPrest;

    final diasVacFrac =
        _mesesTrabajados * ((diasVacAnual + diasBonoVacAnual) / 12.0);
    final diasUtilFrac = _mesesTrabajados * (diasUtilAnual / 12.0);

    final diasSemRaw = _diasSemanaCtrl.text.trim().isEmpty
        ? 7.0
        : _parseNum(_diasSemanaCtrl.text);
    _diasSemanaAplicados = diasSemRaw.clamp(0.0, 7.0);
    final factorSem = _diasSemanaAplicados / 7.0;

    _detallePrestacionesBruto = 0.0;
    _detallePrestaciones = 0.0;
    _detalleVacaciones = 0.0;
    _detalleUtilidades = 0.0;
    _detalleSemana = 0.0;
    _detalleAyudaFamiliar = 0.0;
    _detalleBonoAlimenticio = 0.0;
    _diasPrestaciones = 0.0;
    _diasVacaciones = 0.0;
    _diasUtilidades = 0.0;
    _totalDiasBeneficios = 0.0;

    final sumarSemana = _esPagoNomina ||
        (esOperacionConBeneficios && _incluirSemanaEnLiquidacion);

    if (sumarSemana) {
      _detalleSemana = _sueldoBase * factorSem;
      _detalleAyudaFamiliar = _ayudaFamiliar * factorSem;
      _detalleBonoAlimenticio = _bonoAlimenticio * factorSem;
    }

    if (esOperacionConBeneficios) {
      _diasPrestaciones = diasPrestFinal;
      _detallePrestacionesBruto = _diasPrestaciones * _salarioIntegral;
      _detallePrestaciones =
          _mathMax(0.0, _detallePrestacionesBruto - _remanentePrestacionesUsd);

      if (_soloPrestacionesRestantes) {
        _diasVacaciones = 0.0;
        _diasUtilidades = 0.0;
        _detalleVacaciones = 0.0;
        _detalleUtilidades = 0.0;
      } else {
        _diasVacaciones = diasVacFrac;
        _diasUtilidades = diasUtilFrac;
        _detalleVacaciones = _diasVacaciones * _salarioDiario;
        _detalleUtilidades = _diasUtilidades * _salarioDiario;
      }
      _totalDiasBeneficios =
          _diasPrestaciones + _diasVacaciones + _diasUtilidades;
    }

    final salExacto = _detalleSemana +
        _detallePrestaciones +
        _detalleVacaciones +
        _detalleUtilidades;
    final noSalExacto = _detalleAyudaFamiliar + _detalleBonoAlimenticio;
    _recalcularAdicionales();

    _totalSalarial = _r2(salExacto);
    _totalNoSalarial = _r2(noSalExacto);
    _totalDivisasCalculado =
        _r2(salExacto + noSalExacto + _totalAdicionalesUSD);

    final descAdelantos =
        (esLiquidacion || esAnticipoAntiguedad) ? _descAdelantosUsd() : 0.0;
    final descRetencion = _retenidoPrestacionesAplicadoUsd;

    _montoNetoDivisas = _r2(
      _mathMax(
        0.0,
        _totalDivisasCalculado -
            _descDeudaUsd() -
            _descFaltasUsd() -
            descAdelantos -
            descRetencion,
      ),
    );
    _montoCtrl.text = _r2(_montoNetoDivisas * tasaActual).toStringAsFixed(2);
    _detalleComision = _r2(_comisionFuentesBs() / tasaActual);
  }

  void _seleccionarTrabajador(Map<String, dynamic> res) {
    _limpiarEstadoOperacion();
    _encontrado = true;
    _historialPrestamos.clear();
    _nombreTrabajador = (res['nombre'] ?? '').toString();
    final cedula = (res['cedula'] ?? '').toString();
    _cedulaReal = cedula;
    if (cedula.isNotEmpty) _cedulaCtrl.text = cedula;

    _sueldoBase = _toDouble(res['sueldoBase']);
    _ayudaFamiliar = _toDouble(res['ayudaFamiliar']);
    _bonoAlimenticio = _toDouble(res['bonoAlimenticio']);
    _deudaPendiente = _r2(_toDouble(res['deudaPendiente']));
    _remanentePrestacionesUsd = _toDouble(res['remanentePrestacionesUsd']);
    _fechaIngresoStr = (res['fechaIngreso'] ?? '').toString();
    if (_fechaIngresoStr.isEmpty) {
      _fechaIngresoStr = DateTime.now().toString().substring(0, 10);
    }

    final estadoStr = (res['estado'] ?? '').toString().toUpperCase();
    _trabajadorInactivo = estadoStr == 'INACTIVO' ||
        estadoStr == 'FINALIZADO' ||
        estadoStr == 'EGRESADO';

    _yaPagadoEnPeriodo = res['yaPagado'] == true;
    final fp = (res['fechaPago'] ?? '').toString();
    final idtx = (res['idTxPago'] ?? '').toString();
    _infoPagoExistente = _yaPagadoEnPeriodo
        ? "Ya pagado en $_periodoSemana${fp.isNotEmpty ? ' ($fp)' : ''}${idtx.isNotEmpty ? ' · $idtx' : ''}"
        : "";

    _descuentoDeudaCtrl.text = _deudaPendiente.toStringAsFixed(2);
    if (_trabajadorInactivo) _tipoOperacion = "Liquidación / Finiquito";

    _adicionales.clear();
    if (res['adicionales'] is List) {
      int i = 0;
      for (final ad in res['adicionales'] as List) {
        if (ad is Map) {
          final catRaw = ad['categoria']?.toString() ?? 'Otro';
          _adicionales.add({
            "id": "adic_${DateTime.now().microsecondsSinceEpoch}_$i",
            "categoria":
                _categoriasAdicional.contains(catRaw) ? catRaw : 'Otro',
            "monto": _toDouble(ad['monto']),
          });
          i++;
        }
      }
    }
    _recalcularAdicionales();
    _calcularValores();
    _cargarHistorialPrestamos(cedula);
  }

  Future<void> _buscarTrabajador({String? criterioOverride}) async {
    final criterio = (criterioOverride ?? _cedulaCtrl.text).trim();
    if (criterio.isEmpty) return;
    setState(() {
      _cargando = true;
      _historialPrestamos.clear();
    });
    try {
      final res = await ApiService.buscarTrabajadorCompleto(criterio);
      if (!mounted) return;

      final dynamic rawLista = res['candidatos'] ??
          res['coincidencias'] ??
          res['resultados'] ??
          res['trabajadores'] ??
          res['items'] ??
          res['lista'] ??
          (res['data'] is List ? res['data'] : null);

      final List<Map<String, dynamic>> candidatos = rawLista is List
          ? rawLista
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList()
          : <Map<String, dynamic>>[];

      setState(() => _cargando = false);

      if (candidatos.length > 1) {
        final elegido = await showDialog<Map<String, dynamic>>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: Text('Coincidencias para "$criterio"'),
            content: SizedBox(
              width: 420,
              child: ListView.separated(
                shrinkWrap: true,
                itemCount: candidatos.length,
                separatorBuilder: (_, __) => const Divider(height: 1),
                itemBuilder: (_, i) {
                  final item = candidatos[i];
                  final nombre =
                      (item['nombre'] ?? item['NOMBRE'] ?? 'Sin nombre')
                          .toString();
                  final ced = (item['cedula'] ??
                          item['CEDULA'] ??
                          item['documento'] ??
                          '')
                      .toString();
                  return ListTile(
                    title: Text(nombre),
                    subtitle: Text(ced.isEmpty ? 'Sin cédula' : 'C.I.: $ced'),
                    onTap: () => Navigator.of(ctx).pop(item),
                  );
                },
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Cancelar'),
              ),
            ],
          ),
        );

        if (!mounted || elegido == null) return;

        final cedElegida = (elegido['cedula'] ??
                elegido['CEDULA'] ??
                elegido['documento'] ??
                '')
            .toString()
            .trim();

        if (cedElegida.isNotEmpty &&
            (elegido['sueldoBase'] == null &&
                elegido['SALARIO_SEMANAL'] == null)) {
          await _buscarTrabajador(criterioOverride: cedElegida);
          return;
        }

        setState(() {
          _soloPrestacionesRestantes = false;
          _seleccionarTrabajador(elegido);
        });
        return;
      }

      if (candidatos.length == 1) {
        setState(() {
          _soloPrestacionesRestantes = false;
          _seleccionarTrabajador(candidatos.first);
        });
        return;
      }

      setState(() {
        if (res['encontrado'] == true) {
          _soloPrestacionesRestantes = false;
          _seleccionarTrabajador(Map<String, dynamic>.from(res));
        } else {
          _encontrado = false;
          _cedulaReal = "";
          _snack("Trabajador no encontrado.", error: true);
        }
      });
    } catch (_) {
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _alternarEstadoTrabajador() async {
    if (!_encontrado || _cedulaReal.isEmpty || _cambiandoEstado) return;
    final nuevoEstado = _trabajadorInactivo ? "ACTIVO" : "INACTIVO";
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          _trabajadorInactivo
              ? "Reactivar trabajador"
              : "Dar de baja trabajador",
          style: const TextStyle(fontSize: 14),
        ),
        content: Text(
          "$_nombreTrabajador (V-$_cedulaReal) pasará a estado $nuevoEstado.",
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text("Cancelar"),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text("Confirmar"),
          ),
        ],
      ),
    );
    if (confirmar != true) return;

    setState(() => _cambiandoEstado = true);
    try {
      final res = await ApiService.registrarAccionConRespuesta(
        "actualizarEstadoTrabajador",
        {
          "cedula": _cedulaReal,
          "estado": nuevoEstado,
          "fechaEgreso": nuevoEstado == "INACTIVO"
              ? DateFormat('yyyy-MM-dd').format(_fechaEgresoSeleccionada)
              : "",
        },
      );
      if (!mounted) return;
      setState(() => _cambiandoEstado = false);
      if (res['status'] == 'SUCCESS' || res['exito'] == true) {
        setState(() => _trabajadorInactivo = nuevoEstado == "INACTIVO");
        _snack("Estado actualizado a $nuevoEstado.");
      } else {
        _snack(res['mensaje']?.toString() ?? "No se pudo cambiar el estado.",
            error: true);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _cambiandoEstado = false);
        _snack("Error al actualizar estado: $e", error: true);
      }
    }
  }

  Future<void> _seleccionarFechaOperacion({required bool esEgreso}) async {
    final inicial = esEgreso ? _fechaEgresoSeleccionada : _fechaCorteReferencia;
    final picked = await showDatePicker(
      context: context,
      initialDate: inicial,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked != null) {
      setState(() {
        if (esEgreso) {
          _fechaEgresoSeleccionada = picked;
        } else {
          _fechaCorteReferencia = picked;
        }
        _calcularValores();
      });
    }
  }

  Future<void> _mostrarDialogoNuevoTrabajador() async {
    final res = await showDialog<bool>(
      context: context,
      builder: (ctx) {
        bool guardando = false;
        return StatefulBuilder(
          builder: (ctx, setLocal) => AlertDialog(
            title: const Text("Registrar Nuevo Trabajador",
                style: TextStyle(fontSize: 14)),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: _nuevoCedulaCtrl,
                    decoration: const InputDecoration(labelText: "Cédula"),
                  ),
                  TextField(
                    controller: _nuevoNombreCtrl,
                    decoration: const InputDecoration(labelText: "Nombre"),
                  ),
                  TextField(
                    controller: _nuevoCargoCtrl,
                    decoration: const InputDecoration(labelText: "Cargo"),
                  ),
                  TextField(
                    controller: _nuevoSueldoCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: "Sueldo Base (semanal USD)"),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: guardando ? null : () => Navigator.pop(ctx, false),
                child: const Text("Cancelar"),
              ),
              ElevatedButton(
                onPressed: guardando
                    ? null
                    : () async {
                        final ced = _nuevoCedulaCtrl.text.trim();
                        final nom = _nuevoNombreCtrl.text.trim();
                        if (ced.isEmpty || nom.isEmpty) return;
                        setLocal(() => guardando = true);
                        final apiRes =
                            await ApiService.registrarAccionConRespuesta(
                          "registrarNuevoTrabajador",
                          {
                            "cedula": ced,
                            "nombre": nom,
                            "cargo": _nuevoCargoCtrl.text.trim(),
                            "fechaIngreso":
                                DateFormat('yyyy-MM-dd').format(DateTime.now()),
                            "sueldoBase": _parseNum(_nuevoSueldoCtrl.text),
                            "ayudaFamiliar": 0,
                            "bonoAlimenticio": 0,
                            "frecuencia": "Semanal",
                          },
                        );
                        if (!ctx.mounted) return;
                        if (apiRes['status'] == 'SUCCESS') {
                          _nuevoCedulaCtrl.clear();
                          _nuevoNombreCtrl.clear();
                          _nuevoCargoCtrl.clear();
                          _nuevoSueldoCtrl.clear();
                          Navigator.pop(ctx, true);
                        } else {
                          setLocal(() => guardando = false);
                          ScaffoldMessenger.of(ctx).showSnackBar(
                            SnackBar(
                              content: Text(
                                  apiRes['mensaje']?.toString() ?? 'Error'),
                            ),
                          );
                        }
                      },
                child: const Text("Guardar"),
              ),
            ],
          ),
        );
      },
    );
    if (res == true) _snack("Trabajador registrado.");
  }

  Future<void> _guardarCorteInformativo() async {
    if (!_encontrado || _procesando) return;
    setState(() => _procesando = true);
    try {
      final fechaCorte = _esAnticipoAntiguedad
          ? _fechaCorteReferencia
          : _fechaEgresoSeleccionada;
      final res = await ApiService.registrarAccionConRespuesta(
        "guardarCorteTrabajador",
        {
          "cedula": _cedulaReal,
          "fechaEgreso": DateFormat('yyyy-MM-dd').format(fechaCorte),
          "sueldoMensualUsd": _sueldoBase * 4,
          "montoSemanaUsd": _sueldoBase,
          "diasSemana": _diasSemanaAplicados,
          "tasa": _tasaActual(),
          "fuenteTasa": _fuenteTasa,
        },
      );
      if (!mounted) return;
      setState(() => _procesando = false);
      if (res['status'] == 'SUCCESS') {
        _snack("Corte guardado: ${res['idTx'] ?? res['folio'] ?? ''}");
      } else {
        _snack(res['mensaje']?.toString() ?? "Error al guardar corte.",
            error: true);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _procesando = false);
        _snack("Error: $e", error: true);
      }
    }
  }

  Future<void> _imprimirComprobanteDesdeRecibo(
    Map<String, dynamic> r, {
    bool es80mm = true,
  }) async {
    Map<String, dynamic> detalle = <String, dynamic>{};
    final dynamic dRaw = r['detalle'];
    if (dRaw is Map) {
      detalle = Map<String, dynamic>.from(dRaw);
    } else if (dRaw is String && dRaw.trim().isNotEmpty) {
      try {
        final parsed = jsonDecode(dRaw);
        if (parsed is Map) detalle = Map<String, dynamic>.from(parsed);
      } catch (_) {}
    }

    String money(dynamic v) => "\$${_fmt.format(_toDouble(v))}";
    String moneyBs(dynamic v) => "Bs ${_fmt.format(_toDouble(v))}";

    final nombre = (detalle['nombre'] ?? r['nombre'] ?? '-').toString();
    final cedula = (detalle['cedula'] ?? r['cedula'] ?? '-').toString();
    final fechaIngreso =
        (detalle['fechaIngreso'] ?? _fechaIngresoStr).toString();
    final fechaEgreso = (detalle['fechaEgreso'] ?? '').toString();
    final tasa = _toDouble(detalle['tasa'] ?? r['tasa']);
    final antigStr = detalle['antiguedad'] is Map
        ? "${detalle['antiguedad']['anios']}a ${detalle['antiguedad']['meses']}m ${detalle['antiguedad']['dias']}d"
        : (detalle['antiguedad'] ?? '-').toString();

    final asignaciones = <(String, double, String?)>[
      ("Semana / Salario", _toDouble(detalle['detSemana']), null),
      ("Ayuda familiar", _toDouble(detalle['detAyudaFamiliar']), null),
      ("Bono alimenticio", _toDouble(detalle['detBonoAlimenticio']), null),
      (
        "Prestaciones (saldo)",
        _toDouble(detalle['detPrestaciones']),
        detalle['detPrestacionesDias'] != null
            ? "${detalle['detPrestacionesDias']}d"
            : null,
      ),
      (
        "Vacaciones + Bono",
        _toDouble(detalle['detVacaciones']),
        detalle['detVacacionesDias'] != null
            ? "${detalle['detVacacionesDias']}d"
            : null,
      ),
      (
        "Utilidades",
        _toDouble(detalle['detUtilidades']),
        detalle['detUtilidadesDias'] != null
            ? "${detalle['detUtilidadesDias']}d"
            : null,
      ),
    ].where((e) => _esMontoActivo(e.$2)).toList();

    final adicionales = <(String, double)>[];
    if (detalle['adicionales'] is List) {
      for (final a in detalle['adicionales'] as List) {
        if (a is Map) {
          final m = _toDouble(a['monto']);
          if (_esMontoActivo(m)) {
            adicionales.add((
              (a['categoria'] ?? a['concepto'] ?? 'Adicional').toString(),
              m,
            ));
          }
        }
      }
    }

    final deducciones = <(String, double)>[
      ("Desc. préstamo", _toDouble(detalle['descuentoDeuda'])),
      ("Desc. faltas", _toDouble(detalle['descuentoFaltas'])),
      (
        "Desc. adelantos ant.",
        _toDouble(detalle['descuentoAdelantosAniosAnteriores']),
      ),
      (
        "Ret. a cuenta Prest.",
        _toDouble(detalle['retenidoPrestacionesUsd']),
      ),
    ].where((e) => _esMontoActivo(e.$2)).toList();

    final deudaAnt = _toDouble(detalle['deudaAnterior']);
    final deudaDesc = _toDouble(detalle['descuentoDeuda']);
    final deudaNuevo = _toDouble(detalle['nuevoSaldoDeuda']);
    final mostrarDeuda = _esMontoActivo(deudaAnt) ||
        _esMontoActivo(deudaDesc) ||
        _esMontoActivo(deudaNuevo);

    final brutoUsd = _toDouble(detalle['montoBrutoUSD'] ?? r['totalBrutoUsd']);
    final netoUsd = _toDouble(detalle['montoUSD'] ?? r['totalNetoUsd']);
    final netoBs = _toDouble(detalle['montoBs'] ?? r['totalNetoBs']);
    final cuenta = (detalle['cuenta'] ?? r['cuenta'] ?? '').toString();
    final notaLegal = (detalle['textoLegal'] ??
            "RECIBO VÁLIDO ÚNICAMENTE POR LOS CONCEPTOS Y PERÍODO/CORTE DETALLADOS, SIN RENUNCIA A DERECHOS IRRENUNCIABLES LOTTT.")
        .toString();

    final doc = pw.Document();
    final double fs = es80mm ? 7.8 : 9.5;
    final double fsTitle = es80mm ? 10.5 : 15.0;

    pw.Widget fila(String k, String v, {bool bold = false}) => pw.Padding(
          padding: const pw.EdgeInsets.symmetric(vertical: 1.4),
          child: pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Expanded(
                child: pw.Text(k,
                    style: pw.TextStyle(
                        fontSize: fs,
                        fontWeight:
                            bold ? pw.FontWeight.bold : pw.FontWeight.normal)),
              ),
              pw.SizedBox(width: 4),
              pw.Text(v,
                  style: pw.TextStyle(
                      fontSize: fs,
                      fontWeight:
                          bold ? pw.FontWeight.bold : pw.FontWeight.normal)),
            ],
          ),
        );

    pw.Widget sec(String t) => pw.Padding(
          padding: const pw.EdgeInsets.only(top: 6, bottom: 2),
          child: pw.Text(t,
              style: pw.TextStyle(
                  fontSize: fs,
                  fontWeight: pw.FontWeight.bold,
                  color: PdfColors.blueGrey800)),
        );

    final contenido = <pw.Widget>[
      pw.Text("CONTROL Y GESTIÓN",
          style:
              pw.TextStyle(fontWeight: pw.FontWeight.bold, fontSize: fsTitle)),
      pw.Text("Folio: ${r['idTx'] ?? '-'} · Fecha: ${r['fecha'] ?? '-'}",
          style: pw.TextStyle(fontSize: fs - 0.5)),
      pw.Text("Tipo: ${r['tipoLabel'] ?? r['tipo'] ?? r['tipoHoja'] ?? '-'}",
          style: pw.TextStyle(fontSize: fs - 0.5)),
      if ((detalle['periodoSemana'] ?? r['periodoSemana'] ?? '')
          .toString()
          .isNotEmpty)
        pw.Text(
          "Período: ${detalle['periodoSemana'] ?? r['periodoSemana']}",
          style: pw.TextStyle(fontSize: fs - 0.5),
        ),
      pw.Divider(thickness: 0.8),
      sec("TRABAJADOR"),
      fila("Nombre", nombre, bold: true),
      fila("Cédula", "V-$cedula"),
      if (fechaIngreso.isNotEmpty) fila("F. Ingreso", fechaIngreso),
      if (fechaEgreso.isNotEmpty) fila("F. Corte/Egreso", fechaEgreso),
      fila("Antigüedad", antigStr),
      if (tasa > 0) fila("Tasa", moneyBs(tasa)),
      if (asignaciones.isNotEmpty) ...[
        pw.Divider(thickness: 0.6),
        sec("ASIGNACIONES"),
        for (final a in asignaciones)
          fila(
            a.$3 != null ? "${a.$1} (${a.$3})" : a.$1,
            money(a.$2),
          ),
      ],
      if (adicionales.isNotEmpty) ...[
        pw.Divider(thickness: 0.6),
        sec("ADICIONALES"),
        for (final a in adicionales) fila(a.$1, money(a.$2)),
      ],
      if (deducciones.isNotEmpty) ...[
        pw.Divider(thickness: 0.6),
        sec("DEDUCCIONES"),
        for (final d in deducciones) fila(d.$1, "-${money(d.$2)}"),
      ],
      pw.Divider(thickness: 0.8),
      sec("RESUMEN"),
      fila("Bruto USD", money(brutoUsd), bold: true),
      fila("NETO USD", money(netoUsd), bold: true),
      fila("NETO BS", moneyBs(netoBs), bold: true),
      if (mostrarDeuda) ...[
        pw.Divider(thickness: 0.6),
        sec("DEUDA"),
        fila("Anterior", money(deudaAnt)),
        fila("Descontado", "-${money(deudaDesc)}"),
        fila("Saldo actual", money(deudaNuevo), bold: true),
      ],
      if (cuenta.isNotEmpty) ...[
        pw.Divider(thickness: 0.6),
        fila("Forma/Cuenta", cuenta),
      ],
      pw.Divider(thickness: 0.6),
      sec("DECLARACIÓN"),
      pw.Text(notaLegal, style: pw.TextStyle(fontSize: fs - 0.8)),
      pw.SizedBox(height: es80mm ? 18 : 34),
      pw.Row(
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        children: [
          pw.Expanded(
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Container(height: 0.7, color: PdfColors.black),
                pw.SizedBox(height: 2),
                pw.Text("Entregado", style: pw.TextStyle(fontSize: fs - 1)),
              ],
            ),
          ),
          pw.SizedBox(width: 12),
          pw.Expanded(
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Container(height: 0.7, color: PdfColors.black),
                pw.SizedBox(height: 2),
                pw.Text("Conforme: V-$cedula",
                    style: pw.TextStyle(fontSize: fs - 1)),
              ],
            ),
          ),
        ],
      ),
    ];

    if (es80mm) {
      doc.addPage(
        pw.MultiPage(
          pageFormat: PdfPageFormat(
            80 * PdfPageFormat.mm,
            320 * PdfPageFormat.mm,
            marginAll: 3 * PdfPageFormat.mm,
          ),
          build: (_) => contenido,
        ),
      );
    } else {
      doc.addPage(
        pw.Page(
          pageFormat: PdfPageFormat.a4,
          margin: const pw.EdgeInsets.all(24),
          build: (_) => pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: contenido,
          ),
        ),
      );
    }

    try {
      await Printing.layoutPdf(
        name: 'Recibo_${r['idTx'] ?? '80mm'}_${es80mm ? '80mm' : 'A4'}',
        onLayout: (format) async => doc.save(),
      );
    } catch (e) {
      _snack("Error al generar PDF: $e", error: true);
    }
  }

  Future<void> _procesarOperacion() async {
    if (!_encontrado) return;
    if (_yaPagadoEnPeriodo && _esPagoNomina) {
      return;
    }

    _calcularValores();

    final tasaUsada = _tasaActual();
    final netoBs = _r2(_montoNetoDivisas * tasaUsada);
    final totalFuentes = _totalFuentesBs();

    if (_fuentesPago.isEmpty || (totalFuentes - netoBs).abs() > 0.01) {
      _snack("Verifica fuentes de pago y que coincidan con el neto.",
          error: true);
      return;
    }

    setState(() => _procesando = true);

    final descDeuda = _descDeudaUsd();
    final descFaltas = _descFaltasUsd();
    final descAdelantos = _descAdelantosAplicadoUsd;
    final nuevoSaldoDeuda = _r2(_mathMax(0.0, _deudaPendiente - descDeuda));
    final esLiquidacion = _tipoOperacion == "Liquidación / Finiquito";
    final idempKey = _generarIdempKey();
    final antiguedadStr =
        "$_anosTrabajados años, $_mesesTrabajados meses, $_diasTrabajados días";

    final res = await ApiService.registrarAccionConRespuesta(
      "procesarOperacionTrabajador",
      {
        "tipoOperacion": _tipoOperacion,
        "periodoSemana": _periodoSemana,
        "idempotenciaKey": idempKey,
        "cedula": _cedulaReal,
        "nombre": _nombreTrabajador,
        "fechaIngreso": _fechaIngresoStr,
        "adicionales": _adicionales,
        "detSemana": _r2(_detalleSemana),
        "detAyudaFamiliar": _r2(_detalleAyudaFamiliar),
        "detBonoAlimenticio": _r2(_detalleBonoAlimenticio),
        "detPrestacionesBruto": _r2(_detallePrestacionesBruto),
        "detPrestaciones": _r2(_detallePrestaciones),
        "detVacaciones": _r2(_detalleVacaciones),
        "detUtilidades": _r2(_detalleUtilidades),
        "soloPrestacionesRestantes": _soloPrestacionesRestantes,
        "prestacionesCausadasUsd": _r2(_detallePrestacionesBruto),
        "abonosPreviosPrestUsd": _r2(_remanentePrestacionesUsd),
        "prestacionesImputadasUsd": _r2(_detallePrestaciones),
        "prestacionesSaldoPendienteUsd": _r2(
          _mathMax(
            0.0,
            _detallePrestacionesBruto -
                _remanentePrestacionesUsd -
                _detallePrestaciones,
          ),
        ),
        "vacacionesEstado": _soloPrestacionesRestantes
            ? "NO_IMPUTADO_EN_ESTE_ACTO"
            : (_esMontoActivo(_detalleVacaciones) ? "IMPUTADO" : "SIN_MONTO"),
        "utilidadesEstado": _soloPrestacionesRestantes
            ? "NO_IMPUTADO_EN_ESTE_ACTO"
            : (_esMontoActivo(_detalleUtilidades) ? "IMPUTADO" : "SIN_MONTO"),
        "textoLegal": _soloPrestacionesRestantes
            ? "RECIBO VÁLIDO POR SEMANA DE TRABAJO Y SALDO PENDIENTE DE PRESTACIONES DETALLADO (VACACIONES/UTILIDADES NO LIQUIDADAS EN ESTE ACTO)."
            : "RECIBO VÁLIDO ÚNICAMENTE POR LOS CONCEPTOS Y PERÍODO/CORTE DETALLADOS, SIN RENUNCIA A DERECHOS IRRENUNCIABLES LOTTT.",
        "montoTotal": _r2(_montoNetoDivisas),
        "montoBruto": _r2(_totalDivisasCalculado),
        "totalSalarial": _r2(_totalSalarial),
        "totalNoSalarial": _r2(_totalNoSalarial),
        "comisionBs": _r2(_comisionFuentesBs()),
        "montoBsNeto": netoBs,
        "descuentoDeuda": descDeuda,
        "descuentoFaltas": descFaltas,
        "deudaAnterior": _r2(_deudaPendiente),
        "nuevoSaldoDeuda": nuevoSaldoDeuda,
        "montoBsCalculado": _r2(totalFuentes),
        "fuentesPago": _fuentesPago,
        "cuentaSalida": _fuentesPago.first['cuenta'].toString(),
        "tasaUSD": tasaUsada,
        "fuenteTasa": _fuenteTasa,
        "origenFondos": _origenFondos,
        "fechaEgreso": esLiquidacion
            ? DateFormat('yyyy-MM-dd').format(_fechaEgresoSeleccionada)
            : (_esAnticipoAntiguedad
                ? DateFormat('yyyy-MM-dd').format(_fechaCorteReferencia)
                : ""),
        "fechaOperacion": DateFormat('yyyy-MM-dd').format(
          esLiquidacion
              ? _fechaEgresoSeleccionada
              : (_esAnticipoAntiguedad
                  ? _fechaCorteReferencia
                  : DateTime.now()),
        ),
        "antiguedad": antiguedadStr,
        "incluirSemanaEnLiquidacion": _incluirSemanaEnLiquidacion,
        "fechaCorteReferencia":
            DateFormat('yyyy-MM-dd').format(_fechaCorteReferencia),
        "descuentoAdelantosAniosAnteriores": descAdelantos,
        "monedaDescuentoAdelantos": _monedaDescuentoAdelantos,
        "retenidoPrestacionesUsd": _retenidoPrestacionesAplicadoUsd,
        "remanentePrestacionesUsd": _remanentePrestacionesUsd,
      },
    );

    if (!mounted) return;
    setState(() => _procesando = false);

    if (res['status'] == "SUCCESS" || res['exito'] == true) {
      final pagoIncluyeSemana =
          _esPagoNomina || (_esConBeneficios && _incluirSemanaEnLiquidacion);

      if (_modoColaActivo &&
          _indiceCola >= 0 &&
          _indiceCola < _colaNomina.length &&
          pagoIncluyeSemana) {
        setState(() {
          _colaNomina[_indiceCola]['yaPagado'] = true;
          _colaNomina[_indiceCola]['fechaPago'] =
              DateFormat('yyyy-MM-dd').format(DateTime.now());
          _colaNomina[_indiceCola]['idTxPago'] =
              (res['idTx'] ?? idempKey).toString();
          _yaPagadoEnPeriodo = true;
        });
      }
      _prepararSiguienteTrabajador();
    } else {
      _snack(res['mensaje']?.toString() ?? "Error al registrar", error: true);
    }
  }

  Widget _card({required String title, required Widget child}) {
    return Card(
      elevation: 1,
      margin: const EdgeInsets.only(bottom: 10),
      color: _superficieCard,
      shadowColor: Colors.black12,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: const BorderSide(color: _bordeSutil),
      ),
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: const TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 11.5,
                color: _azulApp,
              ),
            ),
            const Divider(height: 12, color: _bordeSutil),
            child,
          ],
        ),
      ),
    );
  }

  Widget _filaValor(
    String label,
    double valor, {
    String prefijo = "\$",
    bool destacar = false,
    Color? colorValor,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1.5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Flexible(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 11,
                color: destacar ? _txtPrimario : _txtSecundario,
                fontWeight: destacar ? FontWeight.bold : FontWeight.normal,
              ),
            ),
          ),
          Text(
            "$prefijo ${_fmt.format(valor)}",
            style: TextStyle(
              fontSize: 11,
              fontWeight: destacar ? FontWeight.bold : FontWeight.w600,
              color: colorValor ?? _txtPrimario,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final screen = MediaQuery.sizeOf(context);
    final maxW = math.min(1140.0, screen.width - 32);
    final maxH = screen.height * 0.92;
    final tasa = _tasaActual();
    final netoBs = _r2(_montoNetoDivisas * tasa);
    final asignadoBs = _totalFuentesBs();
    final restanteBs = _r2(netoBs - asignadoBs);
    final esLiquidacion = _tipoOperacion == "Liquidación / Finiquito";
    final esAnticipoAntiguedad = _esAnticipoAntiguedad;
    final mostrarControlCorte = _esConBeneficios;
    final descAdelantos =
        (esLiquidacion || esAnticipoAntiguedad) ? _descAdelantosUsd() : 0.0;

    final baseTheme = Theme.of(context);
    final modalTheme = baseTheme.copyWith(
      brightness: Brightness.light,
      colorScheme: const ColorScheme.light(
        primary: _azulApp,
        onPrimary: Colors.white,
        secondary: _oroApp,
        tertiary: _verdeApp,
        surface: _superficieCard,
        onSurface: _txtPrimario,
        outlineVariant: _bordeSutil,
        error: _rojoApp,
      ),
      textTheme: baseTheme.textTheme.apply(
        bodyColor: _txtPrimario,
        displayColor: _txtPrimario,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF8FAFC),
        isDense: true,
        labelStyle: const TextStyle(color: _txtSecundario, fontSize: 11),
        hintStyle: const TextStyle(color: _txtSuave, fontSize: 11),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: _bordeSutil),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: _azulApp, width: 1.4),
        ),
      ),
    );

    return Theme(
      data: modalTheme,
      child: Dialog(
        backgroundColor: _bgOscuro,
        insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: _bordeSutil),
        ),
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxW, maxHeight: maxH),
          child: Column(
            children: [
              Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF0D47A1), Color(0xFF1976D2)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                ),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  runAlignment: WrapAlignment.center,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.assignment_ind,
                            color: Colors.white, size: 19),
                        SizedBox(width: 8),
                        Text(
                          "Nómina y Liquidaciones LOTTT",
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 13.5,
                          ),
                        ),
                      ],
                    ),
                    Wrap(
                      spacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            _rangoSemanaTexto,
                            style: const TextStyle(
                                color: Colors.white, fontSize: 11),
                          ),
                        ),
                        TextButton.icon(
                          onPressed:
                              _cargandoCola ? null : () => _iniciarColaNomina(),
                          icon: const Icon(Icons.play_arrow,
                              color: _oroHeader, size: 16),
                          label: Text(
                            _modoColaActivo ? "Recargar Cola" : "Iniciar Cola",
                            style: const TextStyle(
                                color: _oroHeader,
                                fontSize: 12,
                                fontWeight: FontWeight.w600),
                          ),
                        ),
                        TextButton.icon(
                          onPressed: _cargandoRecibos ? null : _cargarRecibos,
                          icon: const Icon(Icons.receipt_long,
                              color: Colors.white, size: 16),
                          label: const Text("Recibos",
                              style:
                                  TextStyle(color: Colors.white, fontSize: 12)),
                        ),
                        IconButton(
                          onPressed: () => Navigator.pop(context),
                          icon: const Icon(Icons.close,
                              color: Colors.white, size: 18),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _cedulaCtrl,
                              focusNode: _cedulaFocusNode,
                              style: const TextStyle(
                                  color: _txtPrimario, fontSize: 12),
                              decoration: const InputDecoration(
                                hintText: "Cédula o Nombre",
                                prefixIcon: Icon(Icons.search,
                                    size: 18, color: _txtSuave),
                              ),
                              onSubmitted: (_) => _buscarTrabajador(),
                            ),
                          ),
                          const SizedBox(width: 8),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: _azulApp,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 18, vertical: 14),
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(8)),
                            ),
                            onPressed:
                                _cargando ? null : () => _buscarTrabajador(),
                            child: const Text("Buscar",
                                style: TextStyle(fontWeight: FontWeight.bold)),
                          ),
                          const SizedBox(width: 6),
                          IconButton(
                            tooltip: "Nuevo trabajador",
                            onPressed: _mostrarDialogoNuevoTrabajador,
                            icon:
                                const Icon(Icons.person_add, color: _verdeApp),
                          ),
                          if (_encontrado)
                            IconButton(
                              tooltip: _trabajadorInactivo
                                  ? "Reactivar trabajador"
                                  : "Dar de baja trabajador",
                              onPressed: _cambiandoEstado
                                  ? null
                                  : _alternarEstadoTrabajador,
                              icon: Icon(
                                _trabajadorInactivo
                                    ? Icons.how_to_reg
                                    : Icons.person_off,
                                color:
                                    _trabajadorInactivo ? _verdeApp : _rojoApp,
                              ),
                            ),
                        ],
                      ),
                      if (_encontrado) ...[
                        const SizedBox(height: 10),
                        _card(
                          title: "DATOS DEL TRABAJADOR",
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Wrap(
                                spacing: 8,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(
                                    "$_nombreTrabajador (V-$_cedulaReal)",
                                    style: const TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 13.5,
                                      color: _txtPrimario,
                                    ),
                                  ),
                                  if (_trabajadorInactivo)
                                    const Chip(
                                      label: Text("INACTIVO",
                                          style: TextStyle(
                                              fontSize: 10,
                                              color: Colors.white)),
                                      backgroundColor: _rojoApp,
                                    ),
                                  if (_yaPagadoEnPeriodo)
                                    const Chip(
                                      label: Text("YA PAGADO",
                                          style: TextStyle(
                                              fontSize: 10,
                                              color: Colors.white)),
                                      backgroundColor: _verdeApp,
                                    ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 14,
                                runSpacing: 4,
                                children: [
                                  Text(
                                      "Semanal: \$${_sueldoBase.toStringAsFixed(2)}",
                                      style: const TextStyle(
                                          fontSize: 11, color: _txtSecundario)),
                                  Text(
                                      "Ayuda: \$${_ayudaFamiliar.toStringAsFixed(2)}",
                                      style: const TextStyle(
                                          fontSize: 11, color: _txtSecundario)),
                                  Text(
                                      "Bono: \$${_bonoAlimenticio.toStringAsFixed(2)}",
                                      style: const TextStyle(
                                          fontSize: 11, color: _txtSecundario)),
                                  Text("Ingreso: $_fechaIngresoStr",
                                      style: const TextStyle(
                                          fontSize: 11, color: _txtSecundario)),
                                  Text(
                                    "Antigüedad: $_anosTrabajados a, $_mesesTrabajados m, $_diasTrabajados d",
                                    style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w600,
                                        color: _txtPrimario),
                                  ),
                                  Text(
                                    "Deuda: \$${_deudaPendiente.toStringAsFixed(2)}",
                                    style: const TextStyle(
                                        fontSize: 11,
                                        color: _rojoApp,
                                        fontWeight: FontWeight.bold),
                                  ),
                                  if (_remanentePrestacionesUsd > 0.005)
                                    Text(
                                      "Abonos Prest.: \$${_remanentePrestacionesUsd.toStringAsFixed(2)}",
                                      style: const TextStyle(
                                          fontSize: 11,
                                          color: _azulApp,
                                          fontWeight: FontWeight.w600),
                                    ),
                                ],
                              ),
                              if (_infoPagoExistente.isNotEmpty) ...[
                                const SizedBox(height: 6),
                                Text(
                                  _infoPagoExistente,
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: _oroApp,
                                      fontWeight: FontWeight.bold),
                                ),
                              ],
                            ],
                          ),
                        ),
                        _card(
                          title: "OPERACIÓN Y PARÁMETROS LOTTT",
                          child: Column(
                            children: [
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  SizedBox(
                                    width: 340,
                                    child: DropdownButtonFormField<String>(
                                      value: _tipoOperacion,
                                      dropdownColor: _superficieCard,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      iconEnabledColor: _txtSecundario,
                                      decoration: const InputDecoration(
                                          labelText: "Tipo de Operación"),
                                      items: _tiposOperacion
                                          .map((t) => DropdownMenuItem(
                                                value: t,
                                                child: Text(t,
                                                    style: const TextStyle(
                                                        color: _txtPrimario,
                                                        fontSize: 12)),
                                              ))
                                          .toList(),
                                      onChanged: (v) {
                                        if (v == null) return;
                                        setState(() {
                                          _tipoOperacion = v;
                                          _calcularValores();
                                        });
                                      },
                                    ),
                                  ),
                                  SizedBox(
                                    width: 220,
                                    child: DropdownButtonFormField<String>(
                                      value: _metodoPrest,
                                      dropdownColor: _superficieCard,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      iconEnabledColor: _txtSecundario,
                                      decoration: const InputDecoration(
                                          labelText: "Método Prestaciones"),
                                      items: const [
                                        DropdownMenuItem(
                                            value: "mensual_5",
                                            child: Text("Mensual 5 días",
                                                style: TextStyle(
                                                    color: _txtPrimario,
                                                    fontSize: 11))),
                                        DropdownMenuItem(
                                            value: "trim_vencido",
                                            child: Text("Trim. vencido",
                                                style: TextStyle(
                                                    color: _txtPrimario,
                                                    fontSize: 11))),
                                        DropdownMenuItem(
                                            value: "trim_iniciado",
                                            child: Text("Trim. iniciado",
                                                style: TextStyle(
                                                    color: _txtPrimario,
                                                    fontSize: 11))),
                                      ],
                                      onChanged: (v) {
                                        if (v == null) return;
                                        setState(() {
                                          _metodoPrest = v;
                                          _calcularValores();
                                        });
                                      },
                                    ),
                                  ),
                                  SizedBox(
                                    width: 170,
                                    child: DropdownButtonFormField<String>(
                                      value: _fuenteTasa,
                                      dropdownColor: _superficieCard,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      iconEnabledColor: _txtSecundario,
                                      decoration: const InputDecoration(
                                          labelText: "Fuente Tasa"),
                                      items: const [
                                        DropdownMenuItem(
                                            value: "BCV",
                                            child: Text("BCV",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                        DropdownMenuItem(
                                            value: "USD_PARALELO",
                                            child: Text("Paralelo",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                        DropdownMenuItem(
                                            value: "USDT",
                                            child: Text("USDT",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                      ],
                                      onChanged: (v) {
                                        if (v != null) {
                                          setState(() => _fuenteTasa = v);
                                        }
                                      },
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  SizedBox(
                                    width: 210,
                                    child: TextField(
                                      controller: _diasUtilAnualCtrl,
                                      keyboardType: TextInputType.number,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      decoration: const InputDecoration(
                                          labelText: "Días Utilidades/Año"),
                                      onChanged: (_) =>
                                          setState(() => _calcularValores()),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 190,
                                    child: TextField(
                                      controller: _diasSemanaCtrl,
                                      keyboardType: TextInputType.number,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      decoration: const InputDecoration(
                                          labelText: "Días Semana (0-7)"),
                                      onChanged: (_) =>
                                          setState(() => _calcularValores()),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 170,
                                    child: TextField(
                                      controller: _tasaEspecialCtrl,
                                      keyboardType: TextInputType.number,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      decoration: const InputDecoration(
                                          labelText: "Tasa USD"),
                                      onChanged: (_) =>
                                          setState(() => _calcularValores()),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 190,
                                    child: DropdownButtonFormField<String>(
                                      value: _origenFondos,
                                      dropdownColor: _superficieCard,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      iconEnabledColor: _txtSecundario,
                                      decoration: const InputDecoration(
                                          labelText: "Origen Fondos"),
                                      items: const [
                                        DropdownMenuItem(
                                            value: "ACUMULADO",
                                            child: Text("Acumulado",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                        DropdownMenuItem(
                                            value: "CAJA",
                                            child: Text("Caja",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                      ],
                                      onChanged: (v) {
                                        if (v != null) {
                                          setState(() => _origenFondos = v);
                                        }
                                      },
                                    ),
                                  ),
                                ],
                              ),
                              if (mostrarControlCorte) ...[
                                const SizedBox(height: 8),
                                Wrap(
                                  spacing: 12,
                                  runSpacing: 8,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    FilterChip(
                                      selected: _soloPrestacionesRestantes &&
                                          _remanentePrestacionesUsd > 0.009,
                                      label: Text(
                                        _remanentePrestacionesUsd > 0.009
                                            ? "Solo Semana + Restante Prest."
                                            : "Sin remanente Prest.",
                                        style: const TextStyle(
                                            fontSize: 12, color: _txtPrimario),
                                      ),
                                      onSelected: _remanentePrestacionesUsd >
                                              0.009
                                          ? (v) => setState(() {
                                                _soloPrestacionesRestantes = v;
                                                _calcularValores();
                                              })
                                          : null,
                                    ),
                                    OutlinedButton.icon(
                                      style: OutlinedButton.styleFrom(
                                        foregroundColor: _azulApp,
                                        side: const BorderSide(color: _azulApp),
                                      ),
                                      onPressed: () =>
                                          _seleccionarFechaOperacion(
                                              esEgreso: esLiquidacion),
                                      icon: const Icon(Icons.calendar_today,
                                          size: 16),
                                      label: Text(
                                        esLiquidacion
                                            ? "Fecha Egreso: ${DateFormat('yyyy-MM-dd').format(_fechaEgresoSeleccionada)}"
                                            : "Fecha Corte: ${DateFormat('yyyy-MM-dd').format(_fechaCorteReferencia)}",
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ],
                          ),
                        ),
                        _card(
                          title: "DESGLOSE CALCULADO",
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                        "Salario diario: \$${_salarioDiario.toStringAsFixed(2)}",
                                        style: const TextStyle(
                                            fontSize: 11,
                                            color: _txtSecundario)),
                                    Text(
                                        "Integral: \$${_salarioIntegral.toStringAsFixed(2)} (x${_factorIntegral.toStringAsFixed(4)})",
                                        style: const TextStyle(
                                            fontSize: 11,
                                            color: _txtSecundario)),
                                    const SizedBox(height: 4),
                                    _filaValor(
                                        "Prestaciones (${_diasPrestaciones.toStringAsFixed(1)} d)",
                                        _detallePrestaciones),
                                    if (_remanentePrestacionesUsd > 0.005)
                                      _filaValor("Abonos previos Prest.",
                                          _remanentePrestacionesUsd,
                                          colorValor: _azulApp),
                                    _filaValor(
                                        "Vacaciones (${_diasVacaciones.toStringAsFixed(1)} d)",
                                        _detalleVacaciones),
                                    _filaValor(
                                        "Utilidades (${_diasUtilidades.toStringAsFixed(1)} d)",
                                        _detalleUtilidades),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  children: [
                                    _filaValor(
                                        "Semana / Nómina", _detalleSemana),
                                    _filaValor("Ayuda familiar",
                                        _detalleAyudaFamiliar),
                                    _filaValor("Bono alimenticio",
                                        _detalleBonoAlimenticio),
                                    _filaValor(
                                        "Adicionales", _totalAdicionalesUSD),
                                    _filaValor("Total Bruto USD",
                                        _totalDivisasCalculado,
                                        destacar: true, colorValor: _oroApp),
                                    const Divider(color: _bordeSutil),
                                    _filaValor(
                                        "Desc. préstamo", _descDeudaUsd(),
                                        colorValor: _rojoApp),
                                    _filaValor("Desc. faltas", _descFaltasUsd(),
                                        colorValor: _rojoApp),
                                    _filaValor(
                                        "Desc. adelantos ant.", descAdelantos,
                                        colorValor: _rojoApp),
                                    _filaValor("Retenido a cuenta de Prest.",
                                        _retenidoPrestacionesAplicadoUsd,
                                        colorValor: _rojoApp),
                                    _filaValor("NETO USD", _montoNetoDivisas,
                                        destacar: true, colorValor: _azulApp),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        _card(
                          title: "PAGOS ADICIONALES",
                          child: Column(
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: DropdownButtonFormField<String>(
                                      value: _categoriaAdicionalTmp,
                                      dropdownColor: _superficieCard,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      iconEnabledColor: _txtSecundario,
                                      items: _categoriasAdicional
                                          .map((c) => DropdownMenuItem(
                                                value: c,
                                                child: Text(c,
                                                    style: const TextStyle(
                                                        color: _txtPrimario,
                                                        fontSize: 12)),
                                              ))
                                          .toList(),
                                      onChanged: (v) {
                                        if (v != null) {
                                          setState(
                                              () => _categoriaAdicionalTmp = v);
                                        }
                                      },
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: TextField(
                                      controller: _adicionalMontoCtrl,
                                      keyboardType: TextInputType.number,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      decoration: const InputDecoration(
                                          hintText: "Monto USD"),
                                    ),
                                  ),
                                  IconButton(
                                    onPressed: _agregarAdicional,
                                    icon: const Icon(Icons.add_circle,
                                        color: _azulApp),
                                  ),
                                ],
                              ),
                              ..._adicionales.asMap().entries.map(
                                    (e) => ListTile(
                                      dense: true,
                                      contentPadding: EdgeInsets.zero,
                                      title: Text("${e.value['categoria']}",
                                          style: const TextStyle(
                                              fontSize: 12,
                                              color: _txtPrimario)),
                                      trailing: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Text(
                                              "\$${_fmt.format(_toDouble(e.value['monto']))}",
                                              style: const TextStyle(
                                                  fontSize: 12,
                                                  color: _txtPrimario)),
                                          IconButton(
                                            icon: const Icon(Icons.delete,
                                                size: 16, color: _rojoApp),
                                            onPressed: () =>
                                                _quitarAdicional(e.key),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                            ],
                          ),
                        ),
                        _card(
                          title: "DESCUENTOS",
                          child: Column(
                            children: [
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Checkbox(
                                    value: _aplicarDescuentoDeuda,
                                    onChanged: (v) => setState(() {
                                      _aplicarDescuentoDeuda = v ?? false;
                                      _calcularValores();
                                    }),
                                  ),
                                  const Text("Préstamo",
                                      style: TextStyle(
                                          fontSize: 12, color: _txtPrimario)),
                                  SizedBox(
                                    width: 100,
                                    child: TextField(
                                      controller: _descuentoDeudaCtrl,
                                      keyboardType: TextInputType.number,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      onChanged: (_) =>
                                          setState(() => _calcularValores()),
                                    ),
                                  ),
                                  DropdownButton<String>(
                                    value: _monedaDescuento,
                                    dropdownColor: _superficieCard,
                                    style: const TextStyle(
                                        color: _txtPrimario, fontSize: 12),
                                    items: const [
                                      DropdownMenuItem(
                                          value: "USD",
                                          child: Text("USD",
                                              style: TextStyle(
                                                  color: _txtPrimario))),
                                      DropdownMenuItem(
                                          value: "Bs",
                                          child: Text("Bs",
                                              style: TextStyle(
                                                  color: _txtPrimario))),
                                    ],
                                    onChanged: (v) => setState(() {
                                      _monedaDescuento = v ?? "USD";
                                      _calcularValores();
                                    }),
                                  ),
                                ],
                              ),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Checkbox(
                                    value: _aplicarDescuentoFaltas,
                                    onChanged: (v) => setState(() {
                                      _aplicarDescuentoFaltas = v ?? false;
                                      _calcularValores();
                                    }),
                                  ),
                                  const Text("Faltas",
                                      style: TextStyle(
                                          fontSize: 12, color: _txtPrimario)),
                                  SizedBox(
                                    width: 100,
                                    child: TextField(
                                      controller: _descuentoFaltasCtrl,
                                      keyboardType: TextInputType.number,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      onChanged: (_) =>
                                          setState(() => _calcularValores()),
                                    ),
                                  ),
                                  DropdownButton<String>(
                                    value: _monedaDescuentoFaltas,
                                    dropdownColor: _superficieCard,
                                    style: const TextStyle(
                                        color: _txtPrimario, fontSize: 12),
                                    items: const [
                                      DropdownMenuItem(
                                          value: "USD",
                                          child: Text("USD",
                                              style: TextStyle(
                                                  color: _txtPrimario))),
                                      DropdownMenuItem(
                                          value: "Bs",
                                          child: Text("Bs",
                                              style: TextStyle(
                                                  color: _txtPrimario))),
                                    ],
                                    onChanged: (v) => setState(() {
                                      _monedaDescuentoFaltas = v ?? "USD";
                                      _calcularValores();
                                    }),
                                  ),
                                ],
                              ),
                              if (esLiquidacion || esAnticipoAntiguedad)
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 6,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Checkbox(
                                      value: _aplicarDescuentoAdelantos,
                                      onChanged: (v) => setState(() {
                                        _aplicarDescuentoAdelantos = v ?? false;
                                        _calcularValores();
                                      }),
                                    ),
                                    const Text("Adelantos años ant.",
                                        style: TextStyle(
                                            fontSize: 12, color: _txtPrimario)),
                                    SizedBox(
                                      width: 100,
                                      child: TextField(
                                        controller: _descuentoAdelantosCtrl,
                                        keyboardType: TextInputType.number,
                                        style: const TextStyle(
                                            color: _txtPrimario, fontSize: 12),
                                        onChanged: (_) =>
                                            setState(() => _calcularValores()),
                                      ),
                                    ),
                                    DropdownButton<String>(
                                      value: _monedaDescuentoAdelantos,
                                      dropdownColor: _superficieCard,
                                      style: const TextStyle(
                                          color: _txtPrimario, fontSize: 12),
                                      items: const [
                                        DropdownMenuItem(
                                            value: "USD",
                                            child: Text("USD",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                        DropdownMenuItem(
                                            value: "Bs",
                                            child: Text("Bs",
                                                style: TextStyle(
                                                    color: _txtPrimario))),
                                      ],
                                      onChanged: (v) => setState(() {
                                        _monedaDescuentoAdelantos = v ?? "USD";
                                        _calcularValores();
                                      }),
                                    ),
                                  ],
                                ),
                              if (esLiquidacion || esAnticipoAntiguedad)
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 6,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Checkbox(
                                      value: _aplicarRetencionPrestaciones,
                                      onChanged: (v) => setState(() {
                                        _aplicarRetencionPrestaciones =
                                            v ?? false;
                                        _calcularValores();
                                      }),
                                    ),
                                    const Text(
                                        "Retener a cuenta de Prestaciones",
                                        style: TextStyle(
                                            fontSize: 12, color: _txtPrimario)),
                                    SizedBox(
                                      width: 100,
                                      child: TextField(
                                        controller: _retenidoPrestacionesCtrl,
                                        keyboardType: TextInputType.number,
                                        style: const TextStyle(
                                            color: _txtPrimario, fontSize: 12),
                                        onChanged: (_) =>
                                            setState(() => _calcularValores()),
                                      ),
                                    ),
                                    if (_remanentePrestacionesUsd > 0.01)
                                      Text(
                                        "Remanente previo: \$${_remanentePrestacionesUsd.toStringAsFixed(2)}",
                                        style: const TextStyle(
                                            fontSize: 10, color: _txtSuave),
                                      ),
                                  ],
                                ),
                            ],
                          ),
                        ),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              flex: 3,
                              child: _card(
                                title: "FUENTES DE PAGO",
                                child: Column(
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child:
                                              DropdownButtonFormField<String>(
                                            value: _cuentaFuenteTmp,
                                            isExpanded: true,
                                            dropdownColor: _superficieCard,
                                            style: const TextStyle(
                                                color: _txtPrimario,
                                                fontSize: 11),
                                            iconEnabledColor: _txtSecundario,
                                            items: _cuentasBancos
                                                .map((c) => DropdownMenuItem(
                                                      value: c,
                                                      child: Text(c,
                                                          style: const TextStyle(
                                                              color:
                                                                  _txtPrimario,
                                                              fontSize: 11)),
                                                    ))
                                                .toList(),
                                            onChanged: (v) => setState(
                                                () => _cuentaFuenteTmp = v!),
                                          ),
                                        ),
                                        const SizedBox(width: 6),
                                        Expanded(
                                          child:
                                              DropdownButtonFormField<String>(
                                            value: _metodoFuenteTmp,
                                            isExpanded: true,
                                            dropdownColor: _superficieCard,
                                            style: const TextStyle(
                                                color: _txtPrimario,
                                                fontSize: 11),
                                            iconEnabledColor: _txtSecundario,
                                            items: _metodosFuente
                                                .map((m) => DropdownMenuItem(
                                                      value: m,
                                                      child: Text(m,
                                                          style: const TextStyle(
                                                              color:
                                                                  _txtPrimario,
                                                              fontSize: 11)),
                                                    ))
                                                .toList(),
                                            onChanged: (v) => setState(
                                                () => _metodoFuenteTmp = v!),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Row(
                                      children: [
                                        Expanded(
                                          child: TextField(
                                            controller: _montoFuenteTmpCtrl,
                                            keyboardType: TextInputType.number,
                                            style: const TextStyle(
                                                color: _txtPrimario,
                                                fontSize: 12),
                                            decoration: const InputDecoration(
                                                hintText: "Monto Bs"),
                                          ),
                                        ),
                                        IconButton(
                                          onPressed: _agregarFuente,
                                          icon: const Icon(Icons.add_circle,
                                              color: _azulApp),
                                        ),
                                      ],
                                    ),
                                    ..._fuentesPago.asMap().entries.map(
                                          (e) => ListTile(
                                            dense: true,
                                            contentPadding: EdgeInsets.zero,
                                            title: Text(
                                                "${e.value['cuenta']} · ${e.value['metodo']}",
                                                style: const TextStyle(
                                                    fontSize: 11,
                                                    color: _txtPrimario)),
                                            trailing: Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                Text(
                                                    "${_fmt.format(_toDouble(e.value['monto']))} Bs",
                                                    style: const TextStyle(
                                                        fontSize: 11,
                                                        color: _txtPrimario)),
                                                IconButton(
                                                  icon: const Icon(Icons.delete,
                                                      size: 16,
                                                      color: _rojoApp),
                                                  onPressed: () =>
                                                      _quitarFuente(e.key),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ),
                                    const Divider(color: _bordeSutil),
                                    _filaValor("Neto USD", _montoNetoDivisas),
                                    _filaValor("Neto Bs", netoBs,
                                        prefijo: "Bs"),
                                    _filaValor(
                                        "Comisiones est.", _detalleComision),
                                    _filaValor("Asignado Bs", asignadoBs,
                                        prefijo: "Bs"),
                                    _filaValor("Restante Bs", restanteBs,
                                        prefijo: "Bs"),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              flex: 2,
                              child: _card(
                                title: "PRÉSTAMOS",
                                child: _cargandoHistorial
                                    ? const Center(
                                        child: Padding(
                                          padding: EdgeInsets.all(8.0),
                                          child: CircularProgressIndicator(
                                              strokeWidth: 2),
                                        ),
                                      )
                                    : _historialPrestamos.isEmpty
                                        ? const Text("Sin movimientos",
                                            style: TextStyle(
                                                fontSize: 11, color: _txtSuave))
                                        : Column(
                                            children: _historialPrestamos
                                                .take(10)
                                                .map((h) {
                                              final m = h is Map ? h : {};
                                              return ListTile(
                                                dense: true,
                                                contentPadding: EdgeInsets.zero,
                                                title: Text(
                                                  (m['concepto'] ?? '')
                                                      .toString(),
                                                  maxLines: 2,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                      fontSize: 10,
                                                      color: _txtPrimario),
                                                ),
                                                subtitle: Text(
                                                    (m['fecha'] ?? '')
                                                        .toString(),
                                                    style: const TextStyle(
                                                        fontSize: 9,
                                                        color: _txtSuave)),
                                                trailing: Text(
                                                  "\$${_fmt.format(_toDouble(m['monto']))}",
                                                  style: const TextStyle(
                                                      fontSize: 11,
                                                      fontWeight:
                                                          FontWeight.bold,
                                                      color: _txtPrimario),
                                                ),
                                              );
                                            }).toList(),
                                          ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 10,
                          runSpacing: 8,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            SizedBox(
                              width: 360,
                              child: ElevatedButton.icon(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: _verdeApp,
                                  foregroundColor: Colors.white,
                                  padding:
                                      const EdgeInsets.symmetric(vertical: 14),
                                  shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(10)),
                                ),
                                onPressed:
                                    _procesando ? null : _procesarOperacion,
                                icon: _procesando
                                    ? const SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                            color: Colors.white),
                                      )
                                    : const Icon(Icons.check_circle_outline),
                                label: Text(
                                  _procesando
                                      ? "Registrando..."
                                      : "REGISTRAR Y GENERAR RECIBO",
                                  style: const TextStyle(
                                      fontWeight: FontWeight.bold),
                                ),
                              ),
                            ),
                            if (esLiquidacion || esAnticipoAntiguedad)
                              OutlinedButton.icon(
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: _azulApp,
                                  side: const BorderSide(color: _azulApp),
                                ),
                                onPressed: _procesando
                                    ? null
                                    : _guardarCorteInformativo,
                                icon: const Icon(Icons.bookmark_add, size: 18),
                                label: const Text("Guardar Corte"),
                              ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
