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

  bool _aplicarDescuentoFaltas = false;
  String _monedaDescuentoFaltas = "USD";

  String _cuentaFuenteTmp = "Caja Efectivo Bs";
  final String _metodoFuenteTmp = "EFECTIVO";
  String _monedaDescuento = "USD"; // "USD" o "Bs"

  bool _cargando = false;
  bool _procesando = false;
  bool _aplicarDescuentoDeuda = false;
  bool _cargandoHistorial = false;

  // ── Cola automática de nómina y control anti-doble pago ──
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

  // ── Parámetros LOTTT v2.1 ──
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

  bool _encontrado = false;
  bool _trabajadorInactivo = false;
  String _nombreTrabajador = "";
  String _cedulaReal = "";
  double _sueldoBase = 0.0;
  double _ayudaFamiliar = 0.0;
  double _bonoAlimenticio = 0.0;
  double _deudaPendiente = 0.0;
  String _fechaIngresoStr = "";
  final DateTime _fechaEgresoSeleccionada = DateTime.now();

  int _anosTrabajados = 0;
  int _mesesTrabajados = 0;
  int _diasTrabajados = 0;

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
    "Liquidación / Finiquito"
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
    "USDT"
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

  String _generarIdempKey() {
    final ced = _soloDigitos(_cedulaReal);
    if (_tipoOperacion == "Abono / Pago de Nómina") {
      return "NOM-$_periodoSemana-$ced";
    }
    if (_tipoOperacion == "Liquidación / Finiquito") {
      final fe = DateFormat('yyyyMMdd').format(_fechaEgresoSeleccionada);
      return "LIQ-$ced-$fe";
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
            "¡Nómina $_periodoSemana completada! ($pagados/${_colaNomina.length} pagados)",
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
          ),
          backgroundColor: Colors.green.shade800,
        ),
      );
    }

    setState(() {
      _cedulaCtrl.clear();
      _cedulaReal = "";
      _encontrado = false;
      _trabajadorInactivo = false;
      _yaPagadoEnPeriodo = false;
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
    if (nuevaFechaRef != null) {
      _actualizarPeriodoSemana(nuevaFechaRef);
    }

    setState(() => _cargandoCola = true);

    try {
      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerColaNomina",
        {"periodoSemana": _periodoSemana},
      );
      if (!mounted) return;

      if (res['status'] != 'SUCCESS' && res['exito'] != true) {
        setState(() => _cargandoCola = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              res['mensaje']?.toString() ??
                  "No se pudo cargar la cola. Verifica 'obtenerColaNomina' en Code.gs.",
              style: const TextStyle(fontSize: 11),
            ),
            backgroundColor: Colors.red.shade800,
          ),
        );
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
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text("No hay trabajadores ACTIVOS en NOMINA_PERSONAL.",
                style: TextStyle(fontSize: 11)),
            backgroundColor: Colors.orange,
          ),
        );
        return;
      }

      final primerPendiente = _buscarSiguientePendiente(despuesDe: -1);
      if (primerPendiente != -1) {
        _cargarTrabajadorDeCola(primerPendiente);
      } else {
        _cargarTrabajadorDeCola(0);
      }
    } catch (e, st) {
      debugPrint('Error cargando cola de nómina: $e\n$st');
      if (!mounted) return;
      setState(() => _cargandoCola = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text("Error al consultar cola de nómina: $e",
              style: const TextStyle(fontSize: 11)),
          backgroundColor: Colors.red.shade800,
        ),
      );
    }
  }

  void _cargarTrabajadorDeCola(int idx) {
    if (idx < 0 || idx >= _colaNomina.length) return;
    final item = _colaNomina[idx];
    setState(() {
      _indiceCola = idx;
      _tipoOperacion = "Abono / Pago de Nómina";
      _seleccionarTrabajador(Map<String, dynamic>.from(item));
    });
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
    if (usd > _deudaPendiente) usd = _deudaPendiente;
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

  String _textoLegal() {
    if (_tipoOperacion == "Liquidación / Finiquito") {
      return "HE RECIBIDO A MI ENTERA SATISFACCION EL PAGO DE MI LIQUIDACIÓN";
    }
    if (_tipoOperacion == "Adelanto de Prest. Soc. + Beneficios") {
      return "HE RECIBIDO A MI ENTERA SATISFACCION EL ADELANTO SOLICITADO";
    }
    return "HE RECIBIDO A MI ENTERA SATISFACCION POR MI SEMANA DE TRABAJO";
  }

  String? _notaLegalBonoAlimenticio() {
    if (_bonoAlimenticio <= 0) return null;
    if (_modalidadBonoAlimenticio == "Efectivo") {
      return "NOTA: El pago en efectivo del beneficio de alimentación puede ser considerado salario por jurisprudencia del TSJ.";
    }
    return "Beneficio de Alimentación otorgado conforme a la Ley de Alimentación para los Trabajadores.";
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
    final netoBs = _r2(_montoNetoDivisas * tasaActual);
    final restante = _r2(netoBs - _totalFuentesBs());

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

  Future<void> _cargarHistorialPrestamos(String cedula) async {
    if (cedula.trim().isEmpty) return;
    setState(() {
      _cargandoHistorial = true;
      _historialPrestamos = [];
    });

    List<dynamic> movimientos = [];
    try {
      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerHistorialTransacciones",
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

    final ingreso = DateTime.tryParse(_fechaIngresoStr) ?? DateTime.now();
    final hoy = (_tipoOperacion == "Liquidación / Finiquito")
        ? _fechaEgresoSeleccionada
        : DateTime.now();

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

    if (_tipoOperacion == "Abono / Pago de Nómina") {
      _detalleSemana = _sueldoBase * factorSem;
      _detalleAyudaFamiliar = _ayudaFamiliar * factorSem;
      _detalleBonoAlimenticio = _bonoAlimenticio * factorSem;
    } else {
      _diasPrestaciones = diasPrestFinal;
      _diasVacaciones = diasVacFrac;
      _diasUtilidades = diasUtilFrac;
      _totalDiasBeneficios =
          _diasPrestaciones + _diasVacaciones + _diasUtilidades;

      _detallePrestaciones = _diasPrestaciones * _salarioIntegral;
      _detalleVacaciones = _diasVacaciones * _salarioDiario;
      _detalleUtilidades = _diasUtilidades * _salarioDiario;

      if (_tipoOperacion == "Liquidación / Finiquito") {
        _detalleSemana = _sueldoBase * factorSem;
        _detalleAyudaFamiliar = _ayudaFamiliar * factorSem;
        _detalleBonoAlimenticio = _bonoAlimenticio * factorSem;
      }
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

    _montoNetoDivisas = _r2(
      _mathMax(
          0.0, _totalDivisasCalculado - _descDeudaUsd() - _descFaltasUsd()),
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
    _fechaIngresoStr = (res['fechaIngreso'] ?? '').toString();
    if (_fechaIngresoStr.isEmpty) {
      _fechaIngresoStr = DateTime.now().toString().substring(0, 10);
    }

    final estadoStr = (res['estado'] ?? '').toString().toUpperCase();
    _trabajadorInactivo = estadoStr == 'INACTIVO' ||
        estadoStr == 'FINALIZADO' ||
        estadoStr == 'EGRESADO';

    _yaPagadoEnPeriodo = res['yaPagado'] == true;
    if (_yaPagadoEnPeriodo) {
      final fp = (res['fechaPago'] ?? '').toString();
      final idtx = (res['idTxPago'] ?? '').toString();
      _infoPagoExistente =
          "Ya pagado en $_periodoSemana${fp.isNotEmpty ? ' ($fp)' : ''}${idtx.isNotEmpty ? ' · $idtx' : ''}";
    } else {
      _infoPagoExistente = "";
    }

    _descuentoDeudaCtrl.text =
        _deudaPendiente >= 5.0 ? "5.00" : _deudaPendiente.toStringAsFixed(2);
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
    final cedula = (criterioOverride ?? _cedulaCtrl.text).trim();
    if (cedula.isEmpty) return;

    setState(() {
      _cargando = true;
      _historialPrestamos.clear();
    });

    try {
      final res = await ApiService.buscarTrabajadorCompleto(cedula);
      if (!mounted) return;
      setState(() {
        _cargando = false;
        if (res['encontrado'] == true) {
          _seleccionarTrabajador(Map<String, dynamic>.from(res));
        } else {
          _encontrado = false;
          _cedulaReal = "";
        }
      });
    } catch (_) {
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _imprimirComprobante(
      Map<String, dynamic> datos, bool esTicket) async {
    final doc = pw.Document();
    final pageFormat = esTicket ? PdfPageFormat.roll80 : PdfPageFormat.a4;
    doc.addPage(
      pw.Page(
        pageFormat: pageFormat,
        build: (_) => pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Text("COMPROBANTE DE PAGO",
                style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
            pw.Text("Trabajador: ${datos['nombre']} (V-${datos['cedula']})"),
            pw.Text("Operación: ${datos['tipo']}"),
            pw.Text(
                "Neto USD: \$ ${_fmt.format(_toDouble(datos['montoUSD']))}"),
            pw.Text("Total Bs: ${_fmt.format(_toDouble(datos['montoBs']))} Bs"),
          ],
        ),
      ),
    );
    await Printing.layoutPdf(onLayout: (format) async => doc.save());
  }

  Future<void> _procesarOperacion() async {
    if (!_encontrado) return;
    if (_yaPagadoEnPeriodo && _tipoOperacion == "Abono / Pago de Nómina") {
      return;
    }

    final tasaUsada = _tasaActual();
    final netoBs = _r2(_montoNetoDivisas * tasaUsada);
    final totalFuentes = _totalFuentesBs();

    if (_fuentesPago.isEmpty || (totalFuentes - netoBs).abs() > 0.01) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content:
              Text("Verifica fuentes de pago y que coincidan con el neto."),
          backgroundColor: Colors.red,
        ),
      );
      return;
    }

    setState(() => _procesando = true);

    final descDeuda = _descDeudaUsd();
    final descFaltas = _descFaltasUsd();
    final nuevoSaldoDeuda = _r2(_mathMax(0.0, _deudaPendiente - descDeuda));
    final esLiquidacion = _tipoOperacion == "Liquidación / Finiquito";
    final fechaEgreso = esLiquidacion
        ? DateFormat('yyyy-MM-dd').format(_fechaEgresoSeleccionada)
        : "";
    final idempKey = _generarIdempKey();

    final payload = {
      "tipoOperacion": _tipoOperacion,
      "periodoSemana": _periodoSemana,
      "idempotenciaKey": idempKey,
      "cedula": _cedulaReal,
      "nombre": _nombreTrabajador,
      "adicionales": _adicionales,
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
      "fechaEgreso": fechaEgreso,
      "notaLegal": _textoLegal(),
      "detComision": _detalleComision,
      "notaLegalBono": _notaLegalBonoAlimenticio(),
    };

    final res = await ApiService.registrarAccionConRespuesta(
      "procesarOperacionTrabajador",
      payload,
    );

    if (!mounted) return;
    setState(() => _procesando = false);

    if (res['status'] == "SUCCESS" || res['exito'] == true) {
      if (_modoColaActivo &&
          _indiceCola >= 0 &&
          _indiceCola < _colaNomina.length &&
          _tipoOperacion == "Abono / Pago de Nómina") {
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
    }
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      child: SizedBox(
        width: 710,
        height: 620,
        child: Column(
          children: [
            AppBar(
              title: const Text("Nómina y Liquidaciones (LOTTT)",
                  style: TextStyle(fontSize: 13)),
              automaticallyImplyLeading: false,
              actions: [
                TextButton(
                  onPressed: _cargandoCola ? null : () => _iniciarColaNomina(),
                  child: Text(
                      _modoColaActivo ? "Recargar Cola" : "Iniciar Cola",
                      style: const TextStyle(color: Colors.amber)),
                ),
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(12),
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _cedulaCtrl,
                          focusNode: _cedulaFocusNode,
                          decoration: const InputDecoration(
                              hintText: "Cédula o Nombre"),
                          onSubmitted: (_) => _buscarTrabajador(),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: _cargando ? null : () => _buscarTrabajador(),
                        child: const Text("Buscar"),
                      ),
                    ],
                  ),
                  if (_encontrado) ...[
                    const SizedBox(height: 12),
                    Text("$_nombreTrabajador (V-$_cedulaReal)",
                        style: const TextStyle(fontWeight: FontWeight.bold)),
                    Text(
                        "Neto USD: \$${_fmt.format(_montoNetoDivisas)} | Fuentes: ${_fmt.format(_totalFuentesBs())} Bs"),
                    Row(
                      children: [
                        Expanded(
                          child: DropdownButton<String>(
                            value: _cuentaFuenteTmp,
                            isExpanded: true,
                            items: _cuentasBancos
                                .map((c) =>
                                    DropdownMenuItem(value: c, child: Text(c)))
                                .toList(),
                            onChanged: (v) =>
                                setState(() => _cuentaFuenteTmp = v!),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextField(
                            controller: _montoFuenteTmpCtrl,
                            decoration:
                                const InputDecoration(hintText: "Monto Bs"),
                          ),
                        ),
                        IconButton(
                          onPressed: _agregarFuente,
                          icon: const Icon(Icons.add_circle),
                        ),
                      ],
                    ),
                    ..._fuentesPago.asMap().entries.map(
                          (e) => ListTile(
                            dense: true,
                            title: Text("${e.value['cuenta']}"),
                            trailing:
                                Text("${_fmt.format(e.value['monto'])} Bs"),
                            onTap: () => _quitarFuente(e.key),
                          ),
                        ),
                    if (_historialPrestamos.isNotEmpty)
                      Text("Movimientos: ${_historialPrestamos.length}"),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: _procesando ? null : _procesarOperacion,
                      child: Text(_procesando
                          ? "Registrando..."
                          : "Registrar Operación"),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
