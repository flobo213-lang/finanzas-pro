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
  final TextEditingController _adicionalMontoCtrl = TextEditingController();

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

  bool _cargando = false;
  bool _procesando = false;
  bool _aplicarDescuentoDeuda = false;
  bool _cargandoHistorial = false;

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
    _adicionalMontoCtrl.dispose();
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

  Future<void> _seleccionarFechaEgreso() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _fechaEgresoSeleccionada,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked != null) {
      setState(() {
        _fechaEgresoSeleccionada = picked;
        _calcularValores();
      });
    }
  }

  Future<void> _mostrarDialogoNuevoTrabajador() async {
    final res = await showDialog<bool>(
      context: context,
      builder: (ctx) {
        return AlertDialog(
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
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text("Cancelar"),
            ),
            ElevatedButton(
              onPressed: () async {
                final ced = _nuevoCedulaCtrl.text.trim();
                final nom = _nuevoNombreCtrl.text.trim();
                if (ced.isEmpty || nom.isEmpty) return;
                final apiRes = await ApiService.registrarAccionConRespuesta(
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
                if (!mounted) return;
                if (apiRes['status'] == 'SUCCESS') {
                  Navigator.pop(ctx, true);
                  _nuevoCedulaCtrl.clear();
                  _nuevoNombreCtrl.clear();
                  _nuevoCargoCtrl.clear();
                  _nuevoSueldoCtrl.clear();
                } else {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(apiRes['mensaje']?.toString() ?? 'Error'),
                      backgroundColor: Colors.red,
                    ),
                  );
                }
              },
              child: const Text("Guardar"),
            ),
          ],
        );
      },
    );
    if (res == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text("Trabajador registrado")),
      );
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
    final antiguedadStr =
        "$_anosTrabajados años, $_mesesTrabajados meses, $_diasTrabajados días";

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
      "detSemana": _r2(_detalleSemana),
      "detPrestaciones": _r2(_detallePrestaciones),
      "detVacaciones": _r2(_detalleVacaciones),
      "detUtilidades": _r2(_detalleUtilidades),
      "detAyudaFamiliar": _r2(_detalleAyudaFamiliar),
      "detBonoAlimenticio": _r2(_detalleBonoAlimenticio),
      "antiguedad": antiguedadStr,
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
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['mensaje']?.toString() ?? "Error al registrar"),
          backgroundColor: Colors.red.shade800,
        ),
      );
    }
  }

  Widget _card({required String title, required Widget child}) {
    return Card(
      elevation: 1,
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title,
                style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 12,
                    color: Colors.blue)),
            const Divider(height: 12),
            child,
          ],
        ),
      ),
    );
  }

  Widget _filaValor(String label, double valor, {String prefijo = "\$"}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1.5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 11)),
          Text("$prefijo ${_fmt.format(valor)}",
              style:
                  const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tasa = _tasaActual();
    final netoBs = _r2(_montoNetoDivisas * tasa);
    final asignadoBs = _totalFuentesBs();
    final restanteBs = _r2(netoBs - asignadoBs);
    final esLiquidacion = _tipoOperacion == "Liquidación / Finiquito";

    return Dialog(
      insetPadding: const EdgeInsets.all(16),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 920, maxHeight: 760),
        child: Column(
          children: [
            Container(
              color: Colors.blue.shade800,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              child: Row(
                children: [
                  const Icon(Icons.assignment_ind,
                      color: Colors.white, size: 18),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text(
                      "Gestión, Nómina y Liquidaciones (LOTTT)",
                      style: TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 13),
                    ),
                  ),
                  Text(
                    _rangoSemanaTexto,
                    style: const TextStyle(color: Colors.white70, fontSize: 11),
                  ),
                  const SizedBox(width: 10),
                  TextButton.icon(
                    onPressed:
                        _cargandoCola ? null : () => _iniciarColaNomina(),
                    icon: const Icon(Icons.play_arrow,
                        color: Colors.amber, size: 16),
                    label: Text(
                      _modoColaActivo ? "Recargar Cola" : "Iniciar Cola",
                      style: const TextStyle(color: Colors.amber, fontSize: 12),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon:
                        const Icon(Icons.close, color: Colors.white, size: 18),
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _cedulaCtrl,
                            focusNode: _cedulaFocusNode,
                            decoration: const InputDecoration(
                              hintText: "Cédula o Nombre",
                              isDense: true,
                              border: OutlineInputBorder(),
                            ),
                            onSubmitted: (_) => _buscarTrabajador(),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          onPressed:
                              _cargando ? null : () => _buscarTrabajador(),
                          child: const Text("Buscar"),
                        ),
                        const SizedBox(width: 6),
                        IconButton(
                          tooltip: "Nuevo trabajador",
                          onPressed: _mostrarDialogoNuevoTrabajador,
                          icon:
                              const Icon(Icons.person_add, color: Colors.green),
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
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    "$_nombreTrabajador (V-$_cedulaReal)",
                                    style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 13),
                                  ),
                                ),
                                if (_trabajadorInactivo)
                                  const Chip(
                                    label: Text("INACTIVO",
                                        style: TextStyle(
                                            fontSize: 10, color: Colors.white)),
                                    backgroundColor: Colors.red,
                                  ),
                                if (_yaPagadoEnPeriodo)
                                  const Chip(
                                    label: Text("YA PAGADO",
                                        style: TextStyle(
                                            fontSize: 10, color: Colors.white)),
                                    backgroundColor: Colors.orange,
                                  ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Wrap(
                              spacing: 14,
                              runSpacing: 4,
                              children: [
                                Text(
                                    "Sueldo semanal: \$${_sueldoBase.toStringAsFixed(2)}",
                                    style: const TextStyle(fontSize: 11)),
                                Text(
                                    "Ayuda familiar: \$${_ayudaFamiliar.toStringAsFixed(2)}",
                                    style: const TextStyle(fontSize: 11)),
                                Text(
                                    "Bono alimenticio: \$${_bonoAlimenticio.toStringAsFixed(2)}",
                                    style: const TextStyle(fontSize: 11)),
                                Text("Ingreso: $_fechaIngresoStr",
                                    style: const TextStyle(fontSize: 11)),
                                Text(
                                  "Antigüedad: $_anosTrabajados a, $_mesesTrabajados m, $_diasTrabajados d",
                                  style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600),
                                ),
                                Text(
                                  "Deuda: \$${_deudaPendiente.toStringAsFixed(2)}",
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: Colors.red,
                                      fontWeight: FontWeight.bold),
                                ),
                              ],
                            ),
                            if (_infoPagoExistente.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                _infoPagoExistente,
                                style: const TextStyle(
                                    fontSize: 11,
                                    color: Colors.orange,
                                    fontWeight: FontWeight.bold),
                              ),
                            ],
                          ],
                        ),
                      ),
                      _card(
                        title:
                            "OPERACIÓN Y PARÁMETROS LOTTT (UTILIDADES / PRESTACIONES)",
                        child: Column(
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  flex: 3,
                                  child: DropdownButtonFormField<String>(
                                    value: _tipoOperacion,
                                    decoration: const InputDecoration(
                                      labelText: "Tipo de Operación",
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                    items: _tiposOperacion
                                        .map((t) => DropdownMenuItem(
                                            value: t,
                                            child: Text(t,
                                                style: const TextStyle(
                                                    fontSize: 12))))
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
                                const SizedBox(width: 8),
                                Expanded(
                                  flex: 2,
                                  child: DropdownButtonFormField<String>(
                                    value: _metodoPrest,
                                    decoration: const InputDecoration(
                                      labelText: "Método Prestaciones",
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                    items: const [
                                      DropdownMenuItem(
                                          value: "mensual_5",
                                          child: Text("Mensual 5 días",
                                              style: TextStyle(fontSize: 11))),
                                      DropdownMenuItem(
                                          value: "trim_vencido",
                                          child: Text("Trim. vencido",
                                              style: TextStyle(fontSize: 11))),
                                      DropdownMenuItem(
                                          value: "trim_iniciado",
                                          child: Text("Trim. iniciado",
                                              style: TextStyle(fontSize: 11))),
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
                              ],
                            ),
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                Expanded(
                                  child: TextField(
                                    controller: _diasUtilAnualCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                      labelText: "Días Utilidades Anuales",
                                      helperText: "Default 30 (Art. 131 LOTTT)",
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                    onChanged: (_) =>
                                        setState(() => _calcularValores()),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: TextField(
                                    controller: _diasSemanaCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                      labelText: "Días Trabajados Semana",
                                      helperText: "0 a 7 (default 7)",
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                    onChanged: (_) =>
                                        setState(() => _calcularValores()),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: TextField(
                                    controller: _tasaEspecialCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                      labelText: "Tasa USD",
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                    onChanged: (_) =>
                                        setState(() => _calcularValores()),
                                  ),
                                ),
                              ],
                            ),
                            if (esLiquidacion) ...[
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      onPressed: _seleccionarFechaEgreso,
                                      icon: const Icon(Icons.calendar_today,
                                          size: 16),
                                      label: Text(
                                        "Fecha Egreso: ${DateFormat('yyyy-MM-dd').format(_fechaEgresoSeleccionada)}",
                                        style: const TextStyle(fontSize: 12),
                                      ),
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
                        child: Column(
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                          "Salario diario: \$${_salarioDiario.toStringAsFixed(2)}",
                                          style: const TextStyle(fontSize: 11)),
                                      Text(
                                          "Salario integral: \$${_salarioIntegral.toStringAsFixed(2)} (factor ${_factorIntegral.toStringAsFixed(4)})",
                                          style: const TextStyle(fontSize: 11)),
                                      Text("Método aplicado: $_metodoAplicado",
                                          style: const TextStyle(
                                              fontSize: 10,
                                              color: Colors.grey)),
                                    ],
                                  ),
                                ),
                                Expanded(
                                  child: Column(
                                    children: [
                                      _filaValor(
                                          "Semana / Nómina", _detalleSemana),
                                      _filaValor("Ayuda familiar",
                                          _detalleAyudaFamiliar),
                                      _filaValor("Bono alimenticio",
                                          _detalleBonoAlimenticio),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            const Divider(),
                            Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                          "Prestaciones: ${_diasPrestaciones.toStringAsFixed(2)} días",
                                          style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600)),
                                      _filaValor("  Subtotal prestaciones",
                                          _detallePrestaciones),
                                      const SizedBox(height: 4),
                                      Text(
                                          "Vacaciones + Bono: ${_diasVacaciones.toStringAsFixed(2)} días",
                                          style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600)),
                                      _filaValor("  Subtotal vacaciones",
                                          _detalleVacaciones),
                                      const SizedBox(height: 4),
                                      Text(
                                          "Utilidades (${_diasUtilAnualCtrl.text} días/año): ${_diasUtilidades.toStringAsFixed(2)} días frac.",
                                          style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600)),
                                      _filaValor("  Subtotal utilidades",
                                          _detalleUtilidades),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    children: [
                                      _filaValor(
                                          "Total Salarial", _totalSalarial),
                                      _filaValor("Total No Salarial",
                                          _totalNoSalarial),
                                      _filaValor(
                                          "Adicionales", _totalAdicionalesUSD),
                                      _filaValor("Total Bruto USD",
                                          _totalDivisasCalculado),
                                      const Divider(),
                                      _filaValor("Descuento préstamo",
                                          _descDeudaUsd()),
                                      _filaValor(
                                          "Descuento faltas", _descFaltasUsd()),
                                      _filaValor("NETO A PAGAR USD",
                                          _montoNetoDivisas),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      _card(
                        title:
                            "PAGOS ADICIONALES (Transporte, Incentivo, Comisión, Viático, Otro)",
                        child: Column(
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: DropdownButtonFormField<String>(
                                    value: _categoriaAdicionalTmp,
                                    decoration: const InputDecoration(
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                    items: _categoriasAdicional
                                        .map((c) => DropdownMenuItem(
                                            value: c,
                                            child: Text(c,
                                                style: const TextStyle(
                                                    fontSize: 12))))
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
                                    decoration: const InputDecoration(
                                      hintText: "Monto USD",
                                      isDense: true,
                                      border: OutlineInputBorder(),
                                    ),
                                  ),
                                ),
                                IconButton(
                                  onPressed: _agregarAdicional,
                                  icon: const Icon(Icons.add_circle,
                                      color: Colors.blue),
                                ),
                              ],
                            ),
                            ..._adicionales.asMap().entries.map(
                                  (e) => ListTile(
                                    dense: true,
                                    contentPadding: EdgeInsets.zero,
                                    title: Text("${e.value['categoria']}",
                                        style: const TextStyle(fontSize: 12)),
                                    trailing: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                            "\$${_fmt.format(_toDouble(e.value['monto']))}",
                                            style:
                                                const TextStyle(fontSize: 12)),
                                        IconButton(
                                          icon: const Icon(Icons.delete,
                                              size: 16, color: Colors.red),
                                          onPressed: () =>
                                              _quitarAdicional(e.key),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                            if (_adicionales.isNotEmpty)
                              Align(
                                alignment: Alignment.centerRight,
                                child: Text(
                                  "Total Adicionales: \$${_totalAdicionalesUSD.toStringAsFixed(2)}",
                                  style: const TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 11),
                                ),
                              ),
                          ],
                        ),
                      ),
                      _card(
                        title: "DESCUENTOS (Préstamo y Faltas)",
                        child: Column(
                          children: [
                            Row(
                              children: [
                                Checkbox(
                                  value: _aplicarDescuentoDeuda,
                                  onChanged: (v) => setState(() {
                                    _aplicarDescuentoDeuda = v ?? false;
                                    _calcularValores();
                                  }),
                                ),
                                const Expanded(
                                  child: Text("Descontar Préstamo",
                                      style: TextStyle(fontSize: 12)),
                                ),
                                SizedBox(
                                  width: 90,
                                  child: TextField(
                                    controller: _descuentoDeudaCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                        isDense: true,
                                        border: OutlineInputBorder()),
                                    onChanged: (_) =>
                                        setState(() => _calcularValores()),
                                  ),
                                ),
                                const SizedBox(width: 6),
                                DropdownButton<String>(
                                  value: _monedaDescuento,
                                  items: const [
                                    DropdownMenuItem(
                                        value: "USD",
                                        child: Text("USD",
                                            style: TextStyle(fontSize: 11))),
                                    DropdownMenuItem(
                                        value: "Bs",
                                        child: Text("Bs",
                                            style: TextStyle(fontSize: 11))),
                                  ],
                                  onChanged: (v) => setState(() {
                                    _monedaDescuento = v ?? "USD";
                                    _calcularValores();
                                  }),
                                ),
                              ],
                            ),
                            Row(
                              children: [
                                Checkbox(
                                  value: _aplicarDescuentoFaltas,
                                  onChanged: (v) => setState(() {
                                    _aplicarDescuentoFaltas = v ?? false;
                                    _calcularValores();
                                  }),
                                ),
                                const Expanded(
                                  child: Text("Descontar Faltas / Días",
                                      style: TextStyle(fontSize: 12)),
                                ),
                                SizedBox(
                                  width: 90,
                                  child: TextField(
                                    controller: _descuentoFaltasCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                        isDense: true,
                                        border: OutlineInputBorder()),
                                    onChanged: (_) =>
                                        setState(() => _calcularValores()),
                                  ),
                                ),
                                const SizedBox(width: 6),
                                DropdownButton<String>(
                                  value: _monedaDescuentoFaltas,
                                  items: const [
                                    DropdownMenuItem(
                                        value: "USD",
                                        child: Text("USD",
                                            style: TextStyle(fontSize: 11))),
                                    DropdownMenuItem(
                                        value: "Bs",
                                        child: Text("Bs",
                                            style: TextStyle(fontSize: 11))),
                                  ],
                                  onChanged: (v) => setState(() {
                                    _monedaDescuentoFaltas = v ?? "USD";
                                    _calcularValores();
                                  }),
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
                                        child: DropdownButtonFormField<String>(
                                          value: _cuentaFuenteTmp,
                                          isExpanded: true,
                                          decoration: const InputDecoration(
                                              isDense: true,
                                              border: OutlineInputBorder()),
                                          items: _cuentasBancos
                                              .map((c) => DropdownMenuItem(
                                                  value: c,
                                                  child: Text(c,
                                                      style: const TextStyle(
                                                          fontSize: 11))))
                                              .toList(),
                                          onChanged: (v) => setState(
                                              () => _cuentaFuenteTmp = v!),
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: DropdownButtonFormField<String>(
                                          value: _metodoFuenteTmp,
                                          isExpanded: true,
                                          decoration: const InputDecoration(
                                              isDense: true,
                                              border: OutlineInputBorder()),
                                          items: _metodosFuente
                                              .map((m) => DropdownMenuItem(
                                                  value: m,
                                                  child: Text(m,
                                                      style: const TextStyle(
                                                          fontSize: 11))))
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
                                          decoration: const InputDecoration(
                                            hintText: "Monto Bs",
                                            isDense: true,
                                            border: OutlineInputBorder(),
                                          ),
                                        ),
                                      ),
                                      IconButton(
                                        onPressed: _agregarFuente,
                                        icon: const Icon(Icons.add_circle,
                                            color: Colors.blue),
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
                                                  fontSize: 11)),
                                          trailing: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              Text(
                                                  "${_fmt.format(e.value['monto'])} Bs",
                                                  style: const TextStyle(
                                                      fontSize: 11)),
                                              IconButton(
                                                icon: const Icon(Icons.delete,
                                                    size: 16,
                                                    color: Colors.red),
                                                onPressed: () =>
                                                    _quitarFuente(e.key),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                  const Divider(),
                                  _filaValor("Neto USD", _montoNetoDivisas),
                                  _filaValor("Neto Bs", netoBs, prefijo: "Bs"),
                                  _filaValor(
                                      "Comisiones est.", _detalleComision),
                                  _filaValor("Total asignado Bs", asignadoBs,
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
                              title: "HISTORIAL MOVIMIENTOS / PRÉSTAMOS",
                              child: _cargandoHistorial
                                  ? const Center(
                                      child: Padding(
                                        padding: EdgeInsets.all(8.0),
                                        child: CircularProgressIndicator(
                                            strokeWidth: 2),
                                      ),
                                    )
                                  : _historialPrestamos.isEmpty
                                      ? const Text(
                                          "Sin movimientos de préstamo",
                                          style: TextStyle(
                                              fontSize: 11, color: Colors.grey))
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
                                                      fontSize: 10)),
                                              subtitle: Text(
                                                  (m['fecha'] ?? '').toString(),
                                                  style: const TextStyle(
                                                      fontSize: 9)),
                                              trailing: Text(
                                                  "\$${_fmt.format(_toDouble(m['monto']))}",
                                                  style: const TextStyle(
                                                      fontSize: 11,
                                                      fontWeight:
                                                          FontWeight.bold)),
                                            );
                                          }).toList(),
                                        ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Colors.blue.shade800,
                                foregroundColor: Colors.white,
                                padding:
                                    const EdgeInsets.symmetric(vertical: 14),
                              ),
                              onPressed:
                                  _procesando ? null : _procesarOperacion,
                              icon: _procesando
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(
                                          strokeWidth: 2, color: Colors.white),
                                    )
                                  : const Icon(Icons.save),
                              label: Text(
                                _procesando
                                    ? "Registrando..."
                                    : "REGISTRAR Y GENERAR RECIBO",
                                style: const TextStyle(
                                    fontWeight: FontWeight.bold),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          OutlinedButton.icon(
                            onPressed: () => _imprimirComprobante({
                              'nombre': _nombreTrabajador,
                              'cedula': _cedulaReal,
                              'tipo': _tipoOperacion,
                              'montoUSD': _montoNetoDivisas,
                              'montoBs': netoBs,
                            }, false),
                            icon: const Icon(Icons.print, size: 18),
                            label: const Text("Imprimir"),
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
    );
  }
}
