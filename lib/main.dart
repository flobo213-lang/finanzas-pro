import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'firebase_options.dart';
import 'modales/modal_cierre_diario.dart';
// IMPORTAMOS LOS DOS MODALES
import 'modales/modal_estado_financiero.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );
  runApp(const MaterialApp(home: TestScreen()));
}

class TestScreen extends StatelessWidget {
  const TestScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text("Prueba de Modales")),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Botón 1: Estado Financiero
            ElevatedButton(
              onPressed: () {
                showDialog(
                  context: context,
                  builder: (_) => const ModalEstadoFinanciero(tasaUSD: 922.56),
                );
              },
              child: const Text("Abrir Estado Financiero"),
            ),
            const SizedBox(height: 20),
            // Botón 2: Cierre Diario
            ElevatedButton(
              onPressed: () {
                showDialog(
                  context: context,
                  builder: (_) => const ModalCierreDiario(tasaUSD: 922.56),
                );
              },
              child: const Text("Abrir Cierre Diario"),
            ),
          ],
        ),
      ),
    );
  }
}
