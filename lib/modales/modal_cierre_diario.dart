import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../servicios/api_service.dart';

class ModalCierreDiario extends StatefulWidget {
  final double tasaUSD;
  const ModalCierreDiario({super.key, required this.tasaUSD});

  @override
  State<ModalCierreDiario> createState() => _ModalCierreDiarioState();
}

class _ModalCierreDiarioState extends State<ModalCierreDiario> {
  final NumberFormat _fmt =
      NumberFormat.currency(locale: 'es_VE', symbol: '', decimalDigits: 2);

  DateTime _fecha = DateTime.now();
  bool _cargando = false;
  Map<String, dynamic>? _datos;

  @override
  void initState() {
    super.initState();
    _consultar();
  }

  Future<void> _consultar() async {
    setState(() => _cargando = true);
    try {
      final fechaStr = DateFormat('yyyy-MM-dd').format(_fecha);
      final res = await ApiService.registrarAccionConRespuesta(
        "obtenerResumenCierreDiario",
        {"fecha": fechaStr},
      );

      if (mounted) {
        setState(() {
          _datos = res;
          _cargando = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _cargando = false);
    }
  }

  Future<void> _seleccionarFecha() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _fecha,
      firstDate: DateTime(2024),
      lastDate: DateTime(2030),
    );
    if (picked != null) {
      setState(() => _fecha = picked);
      _consultar();
    }
  }

  @override
  Widget build(BuildContext context) {
    final esMovil = MediaQuery.of(context).size.width < 700;

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      child: Container(
        width: esMovil ? MediaQuery.of(context).size.width * 0.95 : 700,
        height: esMovil ? MediaQuery.of(context).size.height * 0.9 : 600,
        decoration: BoxDecoration(
            color: Colors.white, borderRadius: BorderRadius.circular(10)),
        child: Column(
          children: [
            // Header
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                    colors: [Color(0xFF0F52BA), Color(0xFF1565C0)]),
                borderRadius: BorderRadius.only(
                    topLeft: Radius.circular(10),
                    topRight: Radius.circular(10)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.point_of_sale,
                      size: 16, color: Colors.white),
                  const SizedBox(width: 8),
                  const Text("CIERRE DIARIO",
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
                      child: const Icon(Icons.close,
                          size: 14, color: Colors.white),
                    ),
                  ),
                ],
              ),
            ),

            // Filtro
            Container(
              padding: const EdgeInsets.all(10),
              color: Colors.grey.shade100,
              child: Row(
                children: [
                  Expanded(
                    child: InkWell(
                      onTap: _seleccionarFecha,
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
                                "Fecha: ${DateFormat('dd/MM/yyyy').format(_fecha)}",
                                style: const TextStyle(
                                    fontSize: 10, fontWeight: FontWeight.bold)),
                          ],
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
            ),

            // Contenido
            Expanded(
              child: _cargando
                  ? const Center(child: CircularProgressIndicator())
                  : _datos == null || _datos!['status'] != 'SUCCESS'
                      ? const Center(
                          child: Text("No hay datos para esta fecha.",
                              style: TextStyle(color: Colors.grey)))
                      : _buildContenido(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildContenido() {
    final cuentas = List<dynamic>.from(_datos!['cuentas'] ?? []);
    final totalVentas = (_datos!['totalVentasDia'] as num?)?.toDouble() ?? 0;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Resumen
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.green.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.green.shade200),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text("VENTA TOTAL DEL DÍA:",
                    style:
                        TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                Text("${_fmt.format(totalVentas)} Bs",
                    style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: Colors.green,
                        fontSize: 14)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text("DISTRIBUCIÓN POR CUENTA",
              style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: Colors.grey)),
          const SizedBox(height: 8),

          ...cuentas.map((c) {
            // Usamos la tasa que envía el backend
            final tasa = (_datos!['tasaBCV'] as num?)?.toDouble() ?? 1;

            final ingBs = (c['ingresos'] as num?)?.toDouble() ?? 0;
            final egrBs = (c['egresos'] as num?)?.toDouble() ?? 0;

            final ingUsd = ingBs / tasa;
            final egrUsd = egrBs / tasa;

            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: Material(
                color: Colors.transparent,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      // Nombre del banco
                      Expanded(
                        flex: 2,
                        child: Text(c['nombre'],
                            style: const TextStyle(
                                fontSize: 12, fontWeight: FontWeight.bold)),
                      ),
                      // Ingresos
                      Expanded(
                        flex: 3,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            const Text("Ingresos",
                                style:
                                    TextStyle(fontSize: 9, color: Colors.grey)),
                            Text("${_fmt.format(ingBs)} Bs",
                                style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.green)),
                            Text("≈ \$ ${_fmt.format(ingUsd)}",
                                style: TextStyle(
                                    fontSize: 9, color: Colors.green.shade700)),
                          ],
                        ),
                      ),
                      const SizedBox(width: 10),
                      // Egresos
                      Expanded(
                        flex: 3,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            const Text("Egresos",
                                style:
                                    TextStyle(fontSize: 9, color: Colors.grey)),
                            Text("${_fmt.format(egrBs)} Bs",
                                style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.red)),
                            Text("≈ \$ ${_fmt.format(egrUsd)}",
                                style: TextStyle(
                                    fontSize: 9, color: Colors.red.shade700)),
                          ],
                        ),
                      ),
                      const SizedBox(width: 5),
                      const Icon(Icons.arrow_forward_ios,
                          size: 12, color: Color(0xFF0F52BA)),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ],
      ),
    );
  }
}
