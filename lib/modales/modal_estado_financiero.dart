import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../servicios/api_service.dart';

class ModalEstadoFinanciero extends StatefulWidget {
  final double tasaUSD;
  const ModalEstadoFinanciero({super.key, required this.tasaUSD});

  @override
  State<ModalEstadoFinanciero> createState() => _ModalEstadoFinancieroState();
}

class _ModalEstadoFinancieroState extends State<ModalEstadoFinanciero> {
  final NumberFormat _fmt =
      NumberFormat.currency(locale: 'es_VE', symbol: '', decimalDigits: 2);

  DateTime _fechaDesde = DateTime(DateTime.now().year, DateTime.now().month, 1);
  DateTime _fechaHasta = DateTime.now();

  bool _cargando = false;
  Map<String, dynamic>? _datos;
  String? _cuentaSeleccionada; // null = Todas

  @override
  void initState() {
    super.initState();
    _consultar();
  }

  Future<void> _consultar() async {
    setState(() => _cargando = true);
    try {
      final desde = DateFormat('yyyy-MM-dd').format(_fechaDesde);
      final hasta = DateFormat('yyyy-MM-dd').format(_fechaHasta);

      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerEstadoFinanciero",
        {"fechaDesde": desde, "fechaHasta": hasta},
      );

      print("🔴 RESPUESTA DEL SERVIDOR: $res");

      if (mounted) {
        setState(() {
          _datos = res;
          _cargando = false;
        });
      }
    } catch (e) {
      print("🔴 ERROR EN FLUTTER: $e");
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _seleccionarFecha(bool esDesde) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: esDesde ? _fechaDesde : _fechaHasta,
      firstDate: DateTime(2024),
      lastDate: DateTime(2030),
    );
    if (picked != null) {
      setState(() {
        if (esDesde)
          _fechaDesde = picked;
        else
          _fechaHasta = picked;
      });
      _consultar();
    }
  }

  @override
  Widget build(BuildContext context) {
    final esMovil = MediaQuery.of(context).size.width < 700;

    return Theme(
      data: Theme.of(context).copyWith(
        // AQUÍ CONTROLAMOS EL TAMAÑO
        textTheme: Theme.of(context).textTheme.apply(
              fontSizeFactor: 0.70, // Reduce el tamaño por defecto un 15%
            ),
      ),
      child: Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        child: Container(
          width: esMovil ? MediaQuery.of(context).size.width * 0.70 : 800,
          height: esMovil ? MediaQuery.of(context).size.height * 0.80 : 600,
          decoration: BoxDecoration(
              color: Colors.white, borderRadius: BorderRadius.circular(10)),
          child: Column(
            children: [
              _buildHeader(),
              _buildFiltros(),
              Expanded(
                  child: _cargando
                      ? const Center(child: CircularProgressIndicator())
                      : _buildContenido()),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: const BoxDecoration(
        gradient:
            LinearGradient(colors: [Color(0xFF0F52BA), Color(0xFF1565C0)]),
        borderRadius: BorderRadius.only(
            topLeft: Radius.circular(10), topRight: Radius.circular(10)),
      ),
      child: Row(
        children: [
          const Icon(Icons.account_balance, size: 16, color: Colors.white),
          const SizedBox(width: 8),
          const Text("ESTADO FINANCIERO EJECUTIVO",
              style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: Colors.white)),
          const Spacer(),
          InkWell(
            onTap: () => Navigator.pop(context),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(4)),
              child: const Icon(Icons.close, size: 14, color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFiltros() {
    return Container(
      padding: const EdgeInsets.all(10),
      color: Colors.grey.shade100,
      child: Row(
        children: [
          Expanded(
            child: InkWell(
              onTap: () => _seleccionarFecha(true),
              child: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(color: Colors.grey.shade300)),
                child: Row(
                  children: [
                    const Icon(Icons.calendar_today,
                        size: 12, color: Color(0xFF0F52BA)),
                    const SizedBox(width: 4),
                    Text(
                        "Desde: ${DateFormat('dd/MM/yyyy').format(_fechaDesde)}",
                        style: const TextStyle(fontSize: 10)),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: InkWell(
              onTap: () => _seleccionarFecha(false),
              child: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(color: Colors.grey.shade300)),
                child: Row(
                  children: [
                    const Icon(Icons.calendar_today,
                        size: 12, color: Color(0xFF0F52BA)),
                    const SizedBox(width: 4),
                    Text(
                        "Hasta: ${DateFormat('dd/MM/yyyy').format(_fechaHasta)}",
                        style: const TextStyle(fontSize: 10)),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          // NUEVO SELECTOR DE CUENTAS
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(4),
                  border: Border.all(color: Colors.grey.shade300)),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  value: _cuentaSeleccionada,
                  isExpanded: true,
                  hint: const Text("Todas las cuentas",
                      style: TextStyle(fontSize: 10)),
                  items: [
                    const DropdownMenuItem<String>(
                        value: null,
                        child: Text("Todas las cuentas",
                            style: TextStyle(fontSize: 10))),
                    ...(_datos?['cuentas'] as List? ?? []).map((c) {
                      return DropdownMenuItem<String>(
                        value: c['id'],
                        child: Text(c['nombre'],
                            style: const TextStyle(fontSize: 10)),
                      );
                    }),
                  ],
                  onChanged: (val) {
                    setState(() => _cuentaSeleccionada = val);
                  },
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF0F52BA)),
            onPressed: _consultar,
            child: const Text("Consultar",
                style: TextStyle(fontSize: 10, color: Colors.white)),
          ),
        ],
      ),
    );
  }

  Widget _buildContenido() {
    // Si hay error, mostramos la respuesta cruda del servidor en la pantalla
    if (_datos == null || _datos!['status'] != 'SUCCESS') {
      return SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text("❌ ERROR DE CONEXIÓN",
                style: TextStyle(
                    color: Colors.red,
                    fontWeight: FontWeight.bold,
                    fontSize: 16)),
            const SizedBox(height: 10),
            const Text("Respuesta recibida del servidor:",
                style: TextStyle(fontWeight: FontWeight.bold)),
            const SizedBox(height: 5),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  border: Border.all(color: Colors.red.shade200)),
              child: Text(_datos.toString(),
                  style:
                      const TextStyle(fontFamily: 'monospace', fontSize: 12)),
            ),
          ],
        ),
      );
    }

    final resumen = _datos!['resumenGlobal'];
    var cuentas = List<dynamic>.from(_datos!['cuentas'] ?? []);

    // FILTRO MÁGICO
    if (_cuentaSeleccionada != null) {
      cuentas = cuentas.where((c) => c['id'] == _cuentaSeleccionada).toList();
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.blue.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.blue.shade200),
            ),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text("Ingresos Totales:",
                        style: TextStyle(fontWeight: FontWeight.bold)),
                    Text("${_fmt.format(resumen['ingresosBs'])} Bs",
                        style: const TextStyle(
                            fontWeight: FontWeight.bold, color: Colors.green)),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text("Egresos Totales:",
                        style: TextStyle(fontWeight: FontWeight.bold)),
                    Text("${_fmt.format(resumen['egresosBs'])} Bs",
                        style: const TextStyle(
                            fontWeight: FontWeight.bold, color: Colors.red)),
                  ],
                ),
                const Divider(),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text("Devaluación (BCV):",
                        style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Colors.deepOrange)),
                    Text("- \$ ${_fmt.format(resumen['devaluacionUsd'].abs())}",
                        style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Colors.deepOrange)),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text("DETALLE POR CUENTA",
              style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: Colors.grey)),
          const SizedBox(height: 8),
          ...cuentas.map((c) {
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Material(
                color: Colors
                    .transparent, // <-- Esto quita la advertencia del ListTile
                borderRadius: BorderRadius.circular(8),
                child: ListTile(
                  title: Text(c['nombre'],
                      style: const TextStyle(
                          fontSize: 12, fontWeight: FontWeight.bold)),
                  subtitle: Text(
                      "Inició: ${_fmt.format(c['saldoInicialBs'])} Bs  |  Terminó: ${_fmt.format(c['saldoFinalBs'])} Bs",
                      style: const TextStyle(fontSize: 10)),
                  trailing: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text("≈ \$ ${_fmt.format(c['saldoFinalUsd'])}",
                          style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF0F52BA))),
                      if (c['devaluacionUsd'] != 0)
                        Text(
                            "Dev: - \$${_fmt.format(c['devaluacionUsd'].abs())}",
                            style: const TextStyle(
                                fontSize: 9, color: Colors.red)),
                    ],
                  ),
                  onTap: () => _mostrarDetalleCuenta(c),
                ),
              ),
            );
          }).toList(),
        ],
      ),
    );
  }

  void _mostrarDetalleCuenta(Map<dynamic, dynamic> c) {
    showDialog(
      context: context,
      builder: (ctx) {
        String filtroTipo = 'TODOS';

        return StatefulBuilder(
          builder: (context, setStateDialog) {
            return Dialog(
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10)),
              child: Container(
                width: MediaQuery.of(context).size.width < 700
                    ? MediaQuery.of(context).size.width * 0.95
                    : 650,
                height: MediaQuery.of(context).size.height * 0.85,
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Header
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text("Movimientos: ${c['nombre']}",
                            style: const TextStyle(
                                fontSize: 14, fontWeight: FontWeight.bold)),
                        IconButton(
                          icon: const Icon(Icons.close, size: 20),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                    const Divider(),

                    // Resumen
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                            "Saldo Inicial: ${_fmt.format(c['saldoInicialBs'])} Bs",
                            style: const TextStyle(fontSize: 10)),
                        Text(
                            "Saldo Final: ${_fmt.format(c['saldoFinalBs'])} Bs",
                            style: const TextStyle(
                                fontSize: 10, fontWeight: FontWeight.bold)),
                      ],
                    ),
                    const SizedBox(height: 10),

                    // Selector de Filtro
                    SizedBox(
                      height: 30,
                      child: Row(
                        children: [
                          _buildFiltroBtn("TODOS", filtroTipo,
                              (v) => setStateDialog(() => filtroTipo = v)),
                          const SizedBox(width: 6),
                          _buildFiltroBtn("INGRESOS", filtroTipo,
                              (v) => setStateDialog(() => filtroTipo = v)),
                          const SizedBox(width: 6),
                          _buildFiltroBtn("EGRESOS", filtroTipo,
                              (v) => setStateDialog(() => filtroTipo = v)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 10),

                    const Text("DETALLE DE OPERACIONES",
                        style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: Colors.grey)),
                    const SizedBox(height: 5),

                    // Lista
                    Expanded(
                      child: FutureBuilder<Map<String, dynamic>>(
                        future: ApiService.registrarAccionConRespuesta(
                          "obtenerEstadoCuenta",
                          {
                            "cuentaId": c['id'],
                            "fechaDesde":
                                DateFormat('yyyy-MM-dd').format(_fechaDesde),
                            "fechaHasta":
                                DateFormat('yyyy-MM-dd').format(_fechaHasta),
                          },
                        ),
                        builder: (context, snapshot) {
                          if (snapshot.connectionState ==
                              ConnectionState.waiting) {
                            return const Center(
                                child: CircularProgressIndicator());
                          }
                          if (!snapshot.hasData ||
                              snapshot.data!['status'] != 'SUCCESS') {
                            return const Center(
                                child: Text("No hay movimientos o error.",
                                    style: TextStyle(color: Colors.grey)));
                          }

                          var movs = List<dynamic>.from(
                              snapshot.data!['movimientos'] ?? []);

                          if (filtroTipo == 'INGRESOS') {
                            movs =
                                movs.where((m) => m['signo'] == '+').toList();
                          } else if (filtroTipo == 'EGRESOS') {
                            movs =
                                movs.where((m) => m['signo'] == '-').toList();
                          }

                          if (movs.isEmpty) {
                            return const Center(
                                child: Text("Sin movimientos para este filtro.",
                                    style: TextStyle(color: Colors.grey)));
                          }

                          return ListView.separated(
                            itemCount: movs.length,
                            separatorBuilder: (_, __) =>
                                Divider(height: 1, color: Colors.grey.shade200),
                            itemBuilder: (context, i) {
                              final m = movs[i];
                              final esIngreso = (m['signo'] == '+');
                              final montoBs = (m['monto'] as num).toDouble();
                              final comision =
                                  (m['comision'] as num?)?.toDouble() ?? 0;

                              // Calculamos el monto neto (si es ingreso, le restamos la comisión)
                              final montoNeto =
                                  esIngreso ? (montoBs - comision) : montoBs;

                              // Limpiamos el texto del concepto para quitar el IDEMP
                              final conceptoLimpio = m['concepto']
                                  .toString()
                                  .replaceAll(RegExp(r'\| IDEMP:[^|]+'), '')
                                  .trim();

                              return Padding(
                                padding: const EdgeInsets.symmetric(
                                    vertical: 8, horizontal: 4),
                                child: Row(
                                  children: [
                                    // Fecha
                                    SizedBox(
                                      width: 60,
                                      child: Text(m['fecha'],
                                          style: const TextStyle(
                                              fontSize: 9, color: Colors.grey)),
                                    ),
                                    // Tipo y Concepto
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(m['tipo'],
                                              style: TextStyle(
                                                  fontSize: 9,
                                                  fontWeight: FontWeight.bold,
                                                  color: esIngreso
                                                      ? Colors.green
                                                      : Colors.red)),
                                          Text(conceptoLimpio,
                                              style:
                                                  const TextStyle(fontSize: 10),
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    // Montos (Neto en Bs y Ref en $)
                                    Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.end,
                                      children: [
                                        Text(
                                            "${esIngreso ? '+' : '-'}${_fmt.format(montoNeto)} Bs",
                                            style: TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.bold,
                                                color: esIngreso
                                                    ? Colors.green
                                                    : Colors.red)),
                                        Text(
                                            "≈ \$ ${_fmt.format(montoNeto / 922.56)}",
                                            style: const TextStyle(
                                                fontSize: 8,
                                                color: Colors.grey)),
                                        if (comision > 0)
                                          Text(
                                              "(- Com: ${_fmt.format(comision)})",
                                              style: const TextStyle(
                                                  fontSize: 8,
                                                  color: Colors.orange)),
                                      ],
                                    ),
                                  ],
                                ),
                              );
                            }, // <-- Cierre del itemBuilder
                          ); // <-- Cierre del ListView.separated
                        }, // <-- Cierre del builder del FutureBuilder
                      ), // <-- Cierre del FutureBuilder
                    ), // <-- Cierre del Expanded
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  // Widget auxiliar para los botones de filtro
  Widget _buildFiltroBtn(String label, String actual, Function(String) onTap) {
    final isActive = actual == label;
    return InkWell(
      onTap: () => onTap(label),
      child: Container(
        alignment: Alignment.center,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        decoration: BoxDecoration(
          color: isActive ? const Color(0xFF0F52BA) : Colors.grey.shade200,
          borderRadius: BorderRadius.circular(4),
          border: Border.all(
              color: isActive ? const Color(0xFF0F52BA) : Colors.grey.shade400),
        ),
        child: Text(
          label,
          style: TextStyle(
              fontSize: 9,
              fontWeight: FontWeight.bold,
              color: isActive ? Colors.white : Colors.black87),
        ),
      ),
    );
  }

  Widget _filaDetalle(String label, dynamic monto,
      {bool esBold = false, bool esUsd = false}) {
    double val = (monto as num?)?.toDouble() ?? 0;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: TextStyle(
                  fontWeight: esBold ? FontWeight.bold : FontWeight.normal)),
          Text("${esUsd ? '\$' : ''}${_fmt.format(val)} ${esUsd ? '' : 'Bs'}",
              style: TextStyle(
                  fontWeight: esBold ? FontWeight.bold : FontWeight.normal)),
        ],
      ),
    );
  }
}
