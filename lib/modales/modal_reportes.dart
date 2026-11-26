import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../servicios/api_service.dart';

class ModalReportes extends StatefulWidget {
  final double tasaUSD;
  const ModalReportes({super.key, required this.tasaUSD});

  @override
  State<ModalReportes> createState() => _ModalReportesState();
}

class _ModalReportesState extends State<ModalReportes>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final NumberFormat _fmt =
      NumberFormat.currency(locale: 'es_VE', symbol: '', decimalDigits: 2);
  // Variables para la pestaña de Cierre
  DateTime _fechaCierre = DateTime.now();
  bool _cargandoCierre = false;
  Map<String, dynamic>? _datosCierre;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final esMovil = MediaQuery.of(context).size.width < 700;

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      child: Container(
        width: esMovil ? MediaQuery.of(context).size.width * 0.95 : 800,
        height: esMovil ? MediaQuery.of(context).size.height * 0.9 : 650,
        decoration: BoxDecoration(
            color: Colors.white, borderRadius: BorderRadius.circular(10)),
        child: Column(
          children: [
            // Encabezado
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
                  const Icon(Icons.assessment, size: 16, color: Colors.white),
                  const SizedBox(width: 8),
                  const Text("REPORTES Y CONSULTAS",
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

            // Pestañas (Tabs)
            Container(
              color: Colors.grey.shade100,
              child: TabBar(
                controller: _tabController,
                labelColor: const Color(0xFF0F52BA),
                unselectedLabelColor: Colors.grey,
                indicatorColor: const Color(0xFF0F52BA),
                labelStyle:
                    const TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
                tabs: const [
                  Tab(
                      text: "CIERRE DIARIO",
                      icon: Icon(Icons.point_of_sale, size: 14)),
                  Tab(
                      text: "ESTADO FINANCIERO",
                      icon: Icon(Icons.account_balance, size: 14)),
                  Tab(text: "NÓMINA", icon: Icon(Icons.badge, size: 14)),
                ],
              ),
            ),

            // Contenido de las pestañas
            Expanded(
              child: TabBarView(
                controller: _tabController,
                children: [
                  _buildTabCierre(),
                  _buildTabFinanciero(),
                  _buildTabNomina(), // Aquí irá la lógica de nómina luego
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTabCierre() {
    return Column(
      children: [
        // Barra de filtros (Fecha)
        Container(
          padding: const EdgeInsets.all(10),
          color: Colors.grey.shade50,
          child: Row(
            children: [
              Expanded(
                child: InkWell(
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _fechaCierre,
                      firstDate: DateTime(2024),
                      lastDate: DateTime(2030),
                    );
                    if (picked != null) {
                      setState(() => _fechaCierre = picked);
                      _consultarCierre();
                    }
                  },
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
                            "Fecha: ${DateFormat('dd/MM/yyyy').format(_fechaCierre)}",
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
                onPressed: _consultarCierre,
                child: const Text("Consultar",
                    style: TextStyle(fontSize: 10, color: Colors.white)),
              ),
            ],
          ),
        ),

        // Contenido (Lista de acordeones)
        Expanded(
          child: _cargandoCierre
              ? const Center(child: CircularProgressIndicator())
              : _datosCierre == null || _datosCierre!['status'] != 'SUCCESS'
                  ? const Center(
                      child: Text("No hay datos para esta fecha.",
                          style: TextStyle(color: Colors.grey)))
                  : _buildListaCierre(),
        ),
      ],
    );
  }

  Future<void> _consultarCierre() async {
    setState(() => _cargandoCierre = true);
    try {
      final fechaStr = DateFormat('yyyy-MM-dd').format(_fechaCierre);
      final res = await ApiService.registrarAccionConRespuesta(
          "obtenerResumenCierreDiario", {"fecha": fechaStr});
      if (mounted) {
        setState(() {
          _datosCierre = res;
          _cargandoCierre = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _cargandoCierre = false);
    }
  }

  Widget _buildListaCierre() {
    final cuentas = List<dynamic>.from(_datosCierre!['cuentas'] ?? []);
    final tasa = (_datosCierre!['tasaBCV'] as num?)?.toDouble() ?? 1;
    final totalVentas =
        (_datosCierre!['totalVentasDia'] as num?)?.toDouble() ?? 0;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Tarjeta de Venta Total
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.green.shade200)),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text("VENTA TOTAL DEL DÍA:",
                    style:
                        TextStyle(fontWeight: FontWeight.bold, fontSize: 11)),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text("${_fmt.format(totalVentas)} Bs",
                        style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Colors.green,
                            fontSize: 13)),
                    Text("≈ \$ ${_fmt.format(totalVentas / tasa)}",
                        style: TextStyle(
                            fontSize: 10,
                            color: Colors.green.shade700,
                            fontWeight: FontWeight.bold)),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Lista de Acordeones
          ...cuentas.map((c) {
            final ingBs = (c['ingresos'] as num?)?.toDouble() ?? 0;
            final egrBs = (c['egresos'] as num?)?.toDouble() ?? 0;

            return Container(
              margin: const EdgeInsets.only(bottom: 6),
              decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: Colors.grey.shade300)),
              child: Theme(
                data: Theme.of(context)
                    .copyWith(dividerColor: Colors.transparent),
                child: ExpansionTile(
                  tilePadding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 0),
                  childrenPadding: const EdgeInsets.all(12),
                  title: Row(
                    children: [
                      Expanded(
                          flex: 2,
                          child: Text(c['nombre'] ?? c['cuenta'],
                              style: const TextStyle(
                                  fontSize: 12, fontWeight: FontWeight.bold))),
                      Expanded(
                        flex: 3,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text("Ing: ${_fmt.format(ingBs)} Bs",
                                style: const TextStyle(
                                    fontSize: 10, color: Colors.green)),
                            Text("Egr: ${_fmt.format(egrBs)} Bs",
                                style: const TextStyle(
                                    fontSize: 10, color: Colors.red)),
                          ],
                        ),
                      ),
                    ],
                  ),
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text("≈ \$ ${_fmt.format(egrBs / tasa)}",
                            style: const TextStyle(
                                fontSize: 10, color: Colors.red)),
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF0F52BA),
                              minimumSize: const Size(100, 30)),
                          icon: const Icon(Icons.list_alt,
                              size: 14, color: Colors.white),
                          label: const Text("Ver Movimientos",
                              style:
                                  TextStyle(fontSize: 9, color: Colors.white)),
                          onPressed: () {
                            // Aquí llamaremos al sub-modal de movimientos
                            // (Lo dejamos para el siguiente paso)
                          },
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        ],
      ),
    );
  }

  Widget _buildTabFinanciero() {
    return const Center(
        child: Text("Pestaña de Estado Financiero (En construcción)",
            style: TextStyle(color: Colors.grey)));
  }

  Widget _buildTabNomina() {
    return const Center(
        child: Text("Pestaña de Nómina (En construcción)",
            style: TextStyle(color: Colors.grey)));
  }
}
