// ============================================================================
// FINANZAS PRO — BACKEND
// Versión: 5.7.5 V245 - Refactor Limpio, Multimoneda y LOTTT v2.1 (2026)
// ============================================================================
// BASE V244:
//   1. obtenerColaNomina() y verificarPagoPeriodoTrabajador() implementadas
//   2. obtenerTasasPorFecha: null-safety en payload
//   3. Switch GET: alias obtenerHistorialTransacciones -> obtenerHistorialPrestamos
//   4. auditarIntegridadSaldos: respeta parámetro dryRun
//   5. registrarOperacion: NO vacía cuentas en silencio si saldo insuficiente
//
// CAMBIOS V245 (PASOS 1–7):
//   6. _extraerDatosCompraDivisa_() + fix COMPRA_DIVISA (Bs vs USD/USDT) en
//      _obtenerCuentasDeMovimiento, _deltasDeMovimiento, obtenerResumenDiarioPorCuenta,
//      obtenerEstadoCuenta, obtenerEstadoFinanciero y anularOperacion
//   7. Eliminada doble comisión en PAGO_NOMINA / LIQUIDACION en resúmenes y auditoría
//   8. Bloqueo de anulación directa de liquidaciones en anularOperacion()
//   9. Sección 15: LOTTT v2.1, cortes, recibos, BCV prioritario, cruce de deuda sin
//      cuenta fantasma, idempotencia exacta y fechas normalizadas
// ============================================================================

var SPREADSHEET_ID = "1hUosJCAw9Xtg1pR5zku5TDpIiiji0cM6TDr-COE-Rqc";

function obtenerSpreadsheet() {
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}
  if (SPREADSHEET_ID && SPREADSHEET_ID !== "") {
    try {
      return SpreadsheetApp.openById(SPREADSHEET_ID);
    } catch (e) {
      throw new Error("No se pudo abrir el Spreadsheet: " + e.toString());
    }
  }
  throw new Error("Spreadsheet no configurado.");
}

function responderJSON(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

function limpiarNumero(valor) {
  if (typeof valor === "number") return valor;
  if (!valor) return 0.0;
  var str = valor.toString().trim();
  var lastComma = str.lastIndexOf(",");
  var lastDot = str.lastIndexOf(".");
  if (lastComma > lastDot) {
    str = str.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    str = str.replace(/,/g, "");
  }
  return parseFloat(str) || 0.0;
}

function _r2(num) {
  var val = limpiarNumero(num);
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function extraerDatosPeticion(e) {
  var action = "";
  var payload = {};
  try {
    if (e && e.postData && e.postData.contents) {
      try {
        var body = JSON.parse(e.postData.contents);
        action = body.action || "";
        payload = body.payload !== undefined ? body.payload : body;
      } catch (errBody) {}
    }
    if (e && e.parameter) {
      action = action || e.parameter.action || "";
      if (e.parameter.payload) {
        try { payload = JSON.parse(e.parameter.payload); } catch (err) { payload = e.parameter.payload; }
      } else if (Object.keys(payload).length === 0) {
        for (var k in e.parameter) { if (k !== "action") payload[k] = e.parameter[k]; }
      }
    }
    if (typeof payload === "string") {
      try { payload = JSON.parse(payload); } catch (ex) {}
    }
  } catch (err) {}
  return { action: action, payload: payload };
}

function doGet(e) {
  try {
    var req = extraerDatosPeticion(e);
    if (req.action !== "") return manejarPeticionApi(req.action, req.payload);
    return responderJSON({ status: "OK", mensaje: "Servidor Activo (GET)" });
  } catch (err) {
    return responderJSON({ status: "ERROR", mensaje: "Excepción GET: " + err.toString() });
  }
}

  function doPost(e) {
  try {
    var req = extraerDatosPeticion(e);
    if (req.action !== "") return manejarPeticionApi(req.action, req.payload);
    return responderJSON({ status: "OK", mensaje: "Servidor Activo (POST)" });
  } catch (err) {
    return responderJSON({ status: "ERROR", mensaje: "Excepción POST: " + err.toString() });
  }
}

function manejarPeticionApi(action, payload) {
  // GETs NO usan lock
  if (action === "obtenerTasas" ||
      action === "obtenerSaldos" ||
      action === "obtenerCuentas" ||
      action === "obtenerEstadoCuenta" ||
      action === "obtenerMaestroCuentas" ||
      action === "obtenerTasasHistorico" ||
      action === "obtenerTasasPorFecha" ||
      action === "verificarEstadoDelDia" ||
      action === "buscarTrabajador" ||
      action === "obtenerConsultasConFecha" ||
      action === "obtenerResumenGerencial" ||
      action === "obtenerPendientes" ||
      action === "obtenerPendientesPorPagar" ||
      action === "buscarGastos" ||
      action === "obtenerEstadisticas" ||
      action === "obtenerCierresDelRango" ||
      action === "obtenerDetalleCierre" ||
      action === "obtenerHistorialPrestamos" ||
      action === "obtenerHistorialTransacciones" ||   // ═══ FIX V244: alias ModalTrabajador ═══
      action === "obtenerConciliacionPorCuenta" ||
      action === "obtenerDetalleRecibo" ||
      action === "obtenerHistorialRecibos" ||
      action === "calcularLiquidacionTrabajador" ||
      action === "obtenerEstadoFinanciero" ||
      action === "obtenerResumenCierreDiario" ||
      action === "obtenerResumenDiarioPorCuenta" ||
      action === "obtenerColaNomina" ||                // ═══ FIX V244: implementada al final ═══
      action === "verificarPagoPeriodoTrabajador" ||   // ═══ FIX V244: implementada al final ═══
      action === "auditarIntegridadSaldos") {
    var resG = { status: "ERROR", mensaje: "Acción: " + action };
    try {
      if (action === "obtenerTasas") resG = obtenerTasasConfig();
      else if (action === "obtenerSaldos") resG = obtenerSaldosActuales();
      else if (action === "obtenerCuentas") resG = obtenerCuentas();
      else if (action === "obtenerEstadoCuenta") resG = obtenerEstadoCuenta(payload);
      else if (action === "obtenerResumenDiarioPorCuenta") resG = obtenerResumenDiarioPorCuenta(payload);
      else if (action === "obtenerMaestroCuentas") resG = obtenerMaestroCuentas();
      else if (action === "obtenerTasasHistorico") resG = obtenerTasasHistorico();
      else if (action === "obtenerTasasPorFecha") {
        // ═══ FIX V244: null-safety en payload ═══
        var pFecha = payload || {};
        var fBuscar = pFecha.fecha || pFecha.fechaDesde || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
        try {
          var bcv = obtenerTasa(fBuscar, "BCV");
          var usdt = obtenerTasa(fBuscar, "USDT");
          resG = { status: "SUCCESS", fecha: fBuscar, BCV: bcv, USDT: usdt };
        } catch (e) {
          resG = { status: "ERROR", mensaje: e.toString() };
        }
      }
      else if (action === "verificarEstadoDelDia") resG = verificarEstadoDelDia();
      else if (action === "buscarTrabajador") resG = buscarTrabajadorCompleto(payload);
      else if (action === "obtenerConsultasConFecha") resG = obtenerConsultasConFecha(payload);
      else if (action === "obtenerResumenGerencial") resG = obtenerResumenGerencial(payload);
      else if (action === "obtenerPendientes") resG = obtenerPendientes(payload);
      else if (action === "obtenerPendientesPorPagar") resG = obtenerPendientesPorPagar();
      else if (action === "buscarGastos") resG = buscarGastos(payload);
      else if (action === "obtenerEstadisticas") resG = obtenerEstadisticas(payload);
      else if (action === "obtenerConciliacionPorCuenta") resG = obtenerConciliacionPorCuenta(payload);
      else if (action === "obtenerCierresDelRango") resG = obtenerCierresDelRango(payload);
      else if (action === "obtenerDetalleCierre") resG = obtenerDetalleCierre(payload);
      else if (action === "obtenerHistorialPrestamos") resG = obtenerHistorialPrestamos(payload);
      // ═══ FIX V244: alias para ModalTrabajador ═══
      else if (action === "obtenerHistorialTransacciones") resG = obtenerHistorialPrestamos(payload);
      else if (action === "obtenerHistorialRecibos") resG = obtenerHistorialRecibos(payload);
      else if (action === "calcularLiquidacionTrabajador") resG = calcularLiquidacionTrabajador(payload);
      else if (action === "obtenerDetalleRecibo") resG = obtenerDetalleRecibo(payload);
      else if (action === "obtenerEstadoFinanciero") resG = obtenerEstadoFinanciero(payload);
      else if (action === "obtenerResumenCierreDiario") resG = obtenerResumenCierreDiario(payload);
      else if (action === "obtenerColaNomina") resG = obtenerColaNomina(payload);
      else if (action === "verificarPagoPeriodoTrabajador") resG = verificarPagoPeriodoTrabajador(payload);
      else if (action === "auditarIntegridadSaldos") resG = auditarIntegridadSaldos(payload ? payload.dryRun : true);
    } catch (err) {
      return responderJSON({ status: "ERROR", mensaje: "Excepción GET: " + err.toString() });
    }
    return responderJSON(resG);
  }

  // POSTs SÍ usan lock
  var lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(30000)) {
      return responderJSON({ status: "ERROR", mensaje: "Servidor ocupado." });
    }
    var res = { status: "ERROR", mensaje: "Acción: " + action };
    if (action === "actualizarTasas") res = actualizarTasas(payload);
    else if (action === "backfillTasasHistoricas") res = backfillTasasHistoricas(payload);
    else if (action === "guardarTasaDelDia") res = guardarTasaDelDia(payload);
    else if (action === "actualizarSaldosYTasas") res = actualizarSaldosYTasas(payload);
    else if (action === "registrarCierreJornada") res = registrarCierreJornada(payload);
    else if (action === "procesarOperacionTrabajador") res = procesarOperacionTrabajador(payload);
    else if (action === "registrarOperacion") res = registrarOperacion(payload);
    else if (action === "registrarIngreso") res = registrarIngreso(payload);
    else if (action === "registrarFaltante") res = registrarFaltante(payload);
    else if (action === "registrarPendiente") res = registrarPendiente(payload);
    else if (action === "marcarPendientePagado") res = marcarPendientePagado(payload);
    else if (action === "registrarCompraDivisa") res = registrarCompraDivisa(payload);
    else if (action === "registrarTraspaso") res = registrarTraspaso(payload);
    else if (action === "registrarCargoFijo") res = registrarCargoFijoMensual(payload);
    else if (action === "anularOperacion") res = anularOperacion(payload);
    else if (action === "actualizarEstadoTrabajador") res = actualizarEstadoTrabajador(payload);
    else if (action === "registrarLiquidacionTrabajador") res = registrarLiquidacionTrabajador(payload);
    else if (action === "guardarCorteTrabajador") res = guardarCorteTrabajador(payload);
    else if (action === "registrarNuevoTrabajador") res = registrarNuevoTrabajador(payload);
    else if (action === "darDeBajaTrabajador") res = darDeBajaTrabajador(payload);
    return responderJSON(res);
  } catch (err) {
    return responderJSON({ status: "ERROR", mensaje: "Excepción POST: " + err.toString() });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

// ============================================================================
// 1. TASAS Y SALDOS
// ============================================================================

function obtenerTasasConfig() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CONFIG") || ss.getSheetByName("TASAS");
  if (!sheet) return { status: "ERROR", mensaje: "No existe CONFIG", tasaUSD: 827.74, tasaUSDT: 965.00 };
  var data = sheet.getDataRange().getValues();
  var tasas = {
    BCV: 827.74, USDT: 965.00, USD_PARALELO: 950.00, EUR: 900.00,
    COMISION_INTERBANCARIA: 0.003,
    COMISION_CREDICARD: 0.25,
    COMISION_BANCO: 0.75
  };
  for (var i = 1; i < data.length; i++) {
    var clave = data[i][0] ? data[i][0].toString().toUpperCase().trim() : "";
    var valor = limpiarNumero(data[i][1]);
    if (clave === "BCV" || clave === "USD" || clave === "TASAUSD") tasas.BCV = valor;
    else if (clave === "USDT" || clave === "TASAUSDT") tasas.USDT = valor;
    else if (clave === "EUR" || clave === "EURO") tasas.EUR = valor;
    else if (clave === "USD_PARALELO" || clave === "PARALELO") tasas.USD_PARALELO = valor;
    else if (clave === "COMISION_INTERBANCARIA") tasas.COMISION_INTERBANCARIA = valor;
    else if (clave === "COMISION_CREDICARD") tasas.COMISION_CREDICARD = valor;
    else if (clave === "COMISION_BANCO") tasas.COMISION_BANCO = valor;
    else if (clave === "USDT_SEED") tasas.USDT_SEED = valor;
    else if (clave === "BCV_SEED") tasas.BCV_SEED = valor;
  }
  var ratioMargen = 1.2487033;
  if (tasas.USDT_SEED && tasas.BCV_SEED && tasas.BCV_SEED > 0) {
    ratioMargen = tasas.USDT_SEED / tasas.BCV_SEED;
  }
  return {
    status: "SUCCESS", tasas: tasas,
    tasaUSD: tasas.BCV, tasaUSDT: tasas.USDT,
    comisionCredicard: tasas.COMISION_CREDICARD,
    comisionBanco: tasas.COMISION_BANCO,
    ratioMargen: ratioMargen,
    usdtSeed: tasas.USDT_SEED || 0,
    bcvSeed: tasas.BCV_SEED || 0
  };
}

function obtenerSaldosActuales() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("SALDOS");
  if (!sheet) return { status: "ERROR", mensaje: "No existe SALDOS", saldos: [], saldosMap: {} };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", saldos: [], saldosMap: {} };
  var data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  var saldosArray = [];
  var saldosMap = {};
  for (var i = 0; i < data.length; i++) {
    var cuenta = data[i][0] ? data[i][0].toString().trim() : "";
    if (cuenta !== "") {
      var monto = limpiarNumero(data[i][1]);
      saldosArray.push({ cuenta: cuenta, monto: monto });
      saldosMap[cuenta] = monto;
    }
  }
  return { status: "SUCCESS", saldos: saldosArray, saldosMap: saldosMap };
}

function obtenerCuentas() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("SALDOS");
  if (!sheet) return { status: "ERROR", cuentas: [] };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", cuentas: [] };
  var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var cuentas = [];
  for (var i = 0; i < data.length; i++) {
    var nombre = data[i][0] ? data[i][0].toString().trim() : "";
    if (nombre !== "") cuentas.push(nombre);
  }
  return { status: "SUCCESS", cuentas: cuentas };
}

function obtenerMaestroCuentas() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("MAESTRO_CUENTAS");
  if (!sheet) {
    sheet = ss.insertSheet("MAESTRO_CUENTAS");
    sheet.appendRow(["Nombre", "Moneda", "Afecta_Cierre"]);
  }
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { status: "SUCCESS", cuentas: [] };
  }
  var data = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  var cuentas = [];
  for (var i = 0; i < data.length; i++) {
    var nombre = data[i][0] ? data[i][0].toString().trim() : "";
    if (nombre !== "") {
      cuentas.push({
        nombre: nombre,
        moneda: data[i][1] ? data[i][1].toString().trim().toUpperCase() : "BS",
        afectaCierre: data[i][2] === true || (data[i][2] && data[i][2].toString().toUpperCase() === "SI") || data[i][2] === "S"
      });
    }
  }
  return { status: "SUCCESS", cuentas: cuentas };
}

function obtenerSaldoCuenta(sheetSaldos, nombreCuenta) {
  var lastRow = sheetSaldos.getLastRow();
  if (lastRow < 2) return 0.0;
  var data = sheetSaldos.getRange(2, 1, lastRow - 1, 2).getValues();
  var keyCleanBuscada = nombreCuenta.toUpperCase().replace(/[_ ]/g, "");
  for (var i = 0; i < data.length; i++) {
    var ctaFila = data[i][0] ? data[i][0].toString().trim() : "";
    var keyCleanFila = ctaFila.toUpperCase().replace(/[_ ]/g, "");
    if (keyCleanFila === keyCleanBuscada) {
      return limpiarNumero(data[i][1]);
    }
  }
  return 0.0;
}

// ============================================================================
// 2. TASAS Y FUENTE DE VERDAD CAMBIARIA (HOJA TASAS)
// ============================================================================

function obtenerHojaTasas(ss) {
  if (!ss) ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS");
  if (!sheet) {
    sheet = ss.insertSheet("TASAS");
    sheet.appendRow(["FECHA", "FUENTE", "MONEDA_BASE", "MONEDA_COTIZADA", "VALOR", "USUARIO", "TIMESTAMP"]);
  }
  return sheet;
}

function obtenerTasa(fecha, fuente) {
  var fuenteNorm = (fuente || "BCV").toString().toUpperCase().trim();
  var fechaBusqueda = fecha ? fecha.toString().substring(0, 10) : Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");

  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS");

  if (sheet) {
    var lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      var data = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
      var mejorTasa = null;
      var mejorFecha = "";

      for (var i = 0; i < data.length; i++) {
        var row = data[i];
        var fRow = _normalizarFecha(row[0], "America/Caracas");
        var fuenteRow = (row[1] || "").toString().trim().toUpperCase();
        var valor = limpiarNumero(row[4]);

        if (fuenteRow === fuenteNorm && fRow !== "" && fRow <= fechaBusqueda && valor > 0) {
          if (mejorFecha === "" || fRow > mejorFecha) {
            mejorFecha = fRow;
            mejorTasa = valor;
          }
        }
      }
      if (mejorTasa !== null && mejorTasa > 0) return mejorTasa;
    }
  }

  try {
    var tf = obtenerTasaPorFecha(fechaBusqueda);
    if (tf && tf[fuenteNorm] && tf[fuenteNorm] > 0) return tf[fuenteNorm];
    if (tf && tf.BCV && tf.BCV > 0) return tf.BCV;
  } catch (e) {}

  try {
    var cfg = obtenerTasasConfig();
    if (cfg && cfg.tasas && cfg.tasas[fuenteNorm] && cfg.tasas[fuenteNorm] > 0) return cfg.tasas[fuenteNorm];
    if (cfg && cfg.tasas && cfg.tasas.BCV && cfg.tasas.BCV > 0) return cfg.tasas.BCV;
    if (cfg && cfg.tasaUSD && cfg.tasaUSD > 0) return cfg.tasaUSD;
  } catch (e) {}

  return 1.0;
}

function actualizarTasas(payload) {
  if (!payload || typeof payload !== "object") {
    return { status: "ERROR", mensaje: "Payload de tasas inválido" };
  }

  var ss = obtenerSpreadsheet();
  var sheetConfig = ss.getSheetByName("CONFIG");
  var sheetTasas = obtenerHojaTasas(ss);

  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var timestamp = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd HH:mm:ss");
  var usuario = (payload.usuario || payload.USUARIO || "SISTEMA").toString().trim();

  var mapaTasas = {};
  if (payload.BCV !== undefined || payload.tasaUSD !== undefined) {
    mapaTasas["BCV"] = limpiarNumero(payload.BCV !== undefined ? payload.BCV : payload.tasaUSD);
  }
  if (payload.USDT !== undefined || payload.tasaUSDT !== undefined) {
    mapaTasas["USDT"] = limpiarNumero(payload.USDT !== undefined ? payload.USDT : payload.tasaUSDT);
  }
  if (payload.USD_PARALELO !== undefined || payload.tasaUSDTParalelo !== undefined || payload.PARALELO !== undefined) {
    mapaTasas["USD_PARALELO"] = limpiarNumero(payload.USD_PARALELO !== undefined ? payload.USD_PARALELO : (payload.tasaUSDTParalelo !== undefined ? payload.tasaUSDTParalelo : payload.PARALELO));
  }
  if (payload.EUR !== undefined || payload.tasaEUR !== undefined) {
    mapaTasas["EUR"] = limpiarNumero(payload.EUR !== undefined ? payload.EUR : payload.tasaEUR);
  }

  var contador = 0;

  if (sheetConfig) {
    var dataC = sheetConfig.getDataRange().getValues();
    for (var fuente in mapaTasas) {
      var val = mapaTasas[fuente];
      if (val <= 0) continue;
      var act = false;
      for (var i = 1; i < dataC.length; i++) {
        var clave = dataC[i][0] ? dataC[i][0].toString().toUpperCase().trim() : "";
        if ((fuente === "BCV" && (clave === "BCV" || clave === "USD")) ||
            (fuente === "USDT" && clave === "USDT") ||
            (fuente === "EUR" && (clave === "EUR" || clave === "EURO")) ||
            (fuente === "USD_PARALELO" && (clave === "USD_PARALELO" || clave === "USDT_PARALELO" || clave === "PARALELO"))) {
          sheetConfig.getRange(i + 1, 2).setValue(val);
          act = true;
          break;
        }
      }
      if (!act) {
        sheetConfig.appendRow([fuente, val]);
      }
    }
  }

  for (var fFuente in mapaTasas) {
    var valorTasa = mapaTasas[fFuente];
    if (valorTasa <= 0) continue;

    var monedaBase = fFuente === "EUR" ? "EUR" : "USD";
    var monedaCotizada = "BS";

    var tipoFuente = (payload.fuente || payload.FUENTE || fFuente).toString().toUpperCase();
    if (tipoFuente !== "MANUAL" && tipoFuente !== "BCV" && tipoFuente !== "USDT" && tipoFuente !== "USD_PARALELO" && tipoFuente !== "EUR") {
      tipoFuente = fFuente;
    }

    sheetTasas.appendRow([
      fechaHoy,
      tipoFuente,
      monedaBase,
      monedaCotizada,
      valorTasa,
      usuario,
      timestamp
    ]);
    contador++;
  }

  try {
    guardarTasaDelDia({
      BCV: mapaTasas["BCV"] || 0,
      USDT: mapaTasas["USDT"] || 0,
      EUR: mapaTasas["EUR"] || 0,
      USD_PARALELO: mapaTasas["USD_PARALELO"] || 0
    });
  } catch (e) {}

  return {
    status: "SUCCESS",
    mensaje: "Tasas actualizadas correctamente",
    actualizados: contador,
    fecha: fechaHoy
  };
}

function backfillTasasHistoricas(payloadOrDryRun) {
  var dryRun = true;
  if (payloadOrDryRun === false || (typeof payloadOrDryRun === "object" && payloadOrDryRun.dryRun === false) || payloadOrDryRun === "false") {
    dryRun = false;
  }

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) {
    return { status: "ERROR", mensaje: "No existe la hoja HISTORIAL" };
  }

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) {
    return { status: "SUCCESS", dryRun: dryRun, totalFilas: 0, modificadas: 0, sinTasa: 0, detalles: [] };
  }

  var data = sheetHist.getRange(2, 1, lastRow - 1, 19).getValues();
  var modificadas = 0;
  var sinTasa = 0;
  var omitidasConTasa = 0;
  var detalles = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim() : "";
    if (!idTx || idTx.indexOf("TX-") !== 0) continue;

    var tasaExistente = row[16] !== undefined && row[16] !== "" ? limpiarNumero(row[16]) : 0;
    if (tasaExistente > 0) {
      omitidasConTasa++;
      continue;
    }

    var fecha = _normalizarFecha(row[1], "America/Caracas");
    var moneda = (row[6] || "BS").toString().trim().toUpperCase();
    var monto = limpiarNumero(row[5] || row[7] || 0);
    var fuente = moneda === "USDT" ? "USDT" : (moneda === "EUR" ? "EUR" : "BCV");

    var tasaEncontrada = 0;
    try {
      tasaEncontrada = obtenerTasa(fecha, fuente);
    } catch (e1) {
      try {
        var tasaHist = obtenerTasaPorFecha(fecha);
        if (tasaHist) {
          if (fuente === "USDT") tasaEncontrada = tasaHist.USDT || tasaHist.BCV;
          else if (fuente === "EUR") tasaEncontrada = tasaHist.EUR || tasaHist.BCV;
          else tasaEncontrada = tasaHist.BCV;
        }
      } catch (e2) {}
    }

    if (tasaEncontrada <= 0 && row[10] && limpiarNumero(row[10]) > 0) {
      tasaEncontrada = limpiarNumero(row[10]);
    }

    if (tasaEncontrada > 0) {
      var montoBs = (moneda === "USD" || moneda === "USDT" || moneda === "EUR") ? (monto * tasaEncontrada) : monto;
      modificadas++;
      detalles.push({
        fila: i + 2,
        idTx: idTx,
        fecha: fecha,
        moneda: moneda,
        monto: monto,
        tasa: tasaEncontrada,
        fuenteTasa: "BACKFILL",
        montoBs: montoBs,
        estado: "OK"
      });

      if (!dryRun) {
        sheetHist.getRange(i + 2, 17).setValue(tasaEncontrada);
        sheetHist.getRange(i + 2, 18).setValue("BACKFILL");
        sheetHist.getRange(i + 2, 19).setValue(montoBs);
        try { sheetHist.getRange(i + 2, 17).clearNote(); } catch (eNote) {}
      }
    } else {
      sinTasa++;
      var nota = "AUDITORÍA: Tasa no encontrada para fecha " + fecha + " y fuente " + fuente;
      detalles.push({
        fila: i + 2,
        idTx: idTx,
        fecha: fecha,
        moneda: moneda,
        monto: monto,
        tasa: null,
        fuenteTasa: null,
        montoBs: null,
        estado: "SIN_TASA",
        nota: nota
      });

      if (!dryRun) {
        sheetHist.getRange(i + 2, 17).setNote(nota);
      }
    }
  }

  return {
    status: "SUCCESS",
    dryRun: dryRun,
    totalFilas: data.length,
    modificadas: modificadas,
    sinTasa: sinTasa,
    omitidasConTasa: omitidasConTasa,
    detalles: detalles
  };
}

function guardarTasaDelDia(payload) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS_HISTORICO");
  if (!sheet) return { status: "ERROR", mensaje: "No existe TASAS_HISTORICO" };

  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var bcv = limpiarNumero(payload.BCV || 0);
  var usdt = limpiarNumero(payload.USDT || 0);
  var eur = limpiarNumero(payload.EUR || 0);
  var paralelo = limpiarNumero(payload.USD_PARALELO || 0);

  var lastRow = sheet.getLastRow();
  var data = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, 5).getValues() : [];

  for (var i = 0; i < data.length; i++) {
    var fechaFila = _normalizarFecha(data[i][0], "America/Caracas");
    if (fechaFila === fechaHoy) {
      sheet.getRange(i + 2, 1, 1, 5).setValues([[fechaHoy, bcv, usdt, eur, paralelo]]);
      return { status: "SUCCESS", mensaje: "Tasa del día actualizada", fecha: fechaHoy };
    }
  }

  sheet.appendRow([fechaHoy, bcv, usdt, eur, paralelo]);
  return { status: "SUCCESS", mensaje: "Tasa del día guardada", fecha: fechaHoy };
}

function obtenerTasasHistorico() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS_HISTORICO");
  if (!sheet) return { status: "ERROR", historico: [] };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", historico: [] };

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  var historico = [];
  for (var i = 0; i < data.length; i++) {
    var fecha = _normalizarFecha(data[i][0], "America/Caracas");
    historico.push({
      fecha: fecha,
      BCV: limpiarNumero(data[i][1]),
      USDT: limpiarNumero(data[i][2]),
      EUR: limpiarNumero(data[i][3]),
      USD_PARALELO: limpiarNumero(data[i][4])
    });
  }
  return { status: "SUCCESS", historico: historico };
}

function obtenerTasaPorFecha(fecha) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS_HISTORICO");
  if (!sheet) return null;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  for (var i = 0; i < data.length; i++) {
    var fechaFila = _normalizarFecha(data[i][0], "America/Caracas");
    if (fechaFila === fecha) {
      return {
        fecha: fecha,
        BCV: limpiarNumero(data[i][1]),
        USDT: limpiarNumero(data[i][2]),
        EUR: limpiarNumero(data[i][3]),
        USD_PARALELO: limpiarNumero(data[i][4])
      };
    }
  }
  return null;
}

function buscarCuenta(nombreCuenta) {
  var nombreClean = (nombreCuenta || "").toString().trim();
  if (!nombreClean) return { cuentaId: "", nombre: "", moneda: "BS" };

  try {
    var mc = obtenerMaestroCuentas();
    if (mc && mc.cuentas && mc.cuentas.length > 0) {
      var keyBuscada = nombreClean.toUpperCase().replace(/[_ ]/g, "");
      for (var i = 0; i < mc.cuentas.length; i++) {
        var c = mc.cuentas[i];
        var keyFila = (c.nombre || "").toUpperCase().replace(/[_ ]/g, "");
        if (keyFila === keyBuscada) {
          return {
            cuentaId: c.nombre,
            nombre: c.nombre,
            moneda: (c.moneda || "BS").toUpperCase()
          };
        }
      }
    }
  } catch (e) {}

  var nameUpper = nombreClean.toUpperCase();
  var moneda = "BS";
  if (nameUpper.indexOf("USDT") !== -1 || nameUpper.indexOf("BINANCE") !== -1) {
    moneda = "USDT";
  } else if (nameUpper.indexOf("USD") !== -1 || nameUpper.indexOf("DOLAR") !== -1 || nameUpper.indexOf("DÓLAR") !== -1 || nameUpper.indexOf("CASH USD") !== -1) {
    moneda = "USD";
  } else if (nameUpper.indexOf("EUR") !== -1 || nameUpper.indexOf("EURO") !== -1) {
    moneda = "EUR";
  }

  return {
    cuentaId: nombreClean,
    nombre: nombreClean,
    moneda: moneda
  };
}

function monedaDeCuenta(nombreCuenta) {
  var c = buscarCuenta(nombreCuenta);
  return c ? c.moneda : "BS";
}

function obtenerDiaSiguienteHabil(fechaStr) {
  var fecha = new Date(fechaStr + "T12:00:00");
  fecha.setDate(fecha.getDate() + 1);
  var diaSemana = fecha.getDay();
  if (diaSemana === 6) fecha.setDate(fecha.getDate() + 2);
  else if (diaSemana === 0) fecha.setDate(fecha.getDate() + 1);
  return Utilities.formatDate(fecha, "America/Caracas", "yyyy-MM-dd");
}

// ============================================================================
// 3. TRABAJADORES
// ============================================================================

function buscarTrabajadorCompleto(params) {
  var busqueda = "";
  if (params) busqueda = (params.cedula || params.ci || params.id || params.busqueda || "").toString().trim().toUpperCase();
  if (busqueda === "" && typeof params === "string") busqueda = params.trim().toUpperCase();

  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("NOMINA_PERSONAL") || ss.getSheetByName("TRABAJADORES") || ss.getSheetByName("PERSONAL");
  if (!sheet) return { status: "ERROR", encontrado: false, mensaje: "No existe pestaña de trabajadores" };

  var data = sheet.getDataRange().getValues();
  var cleanBusquedaNum = busqueda.replace(/[^0-9]/g, "");
  var resultados = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var cedulaFila = (row[2] || row[0] || "").toString().trim();
    var nombreFila = (row[1] || "").toString().trim().toUpperCase();
    var cleanCedulaFila = cedulaFila.replace(/[^0-9]/g, "");

    var coincide = false;
    if (cleanBusquedaNum !== "" && cleanCedulaFila === cleanBusquedaNum) coincide = true;
    else if (busqueda !== "" && nombreFila.indexOf(busqueda) !== -1) coincide = true;

    if (coincide) {
      var fechaIng = "2026-01-01";
      if (row[4]) {
        try { fechaIng = Utilities.formatDate(new Date(row[4]), "America/Caracas", "yyyy-MM-dd"); }
        catch (e) { fechaIng = row[4].toString().substring(0, 10); }
      }
      var adicionales = [];
      if (row[12]) {
        try { adicionales = JSON.parse(row[12].toString()); if (!Array.isArray(adicionales)) adicionales = []; } catch (e) { adicionales = []; }
      }
      var itemTrabajador = {
        status: "SUCCESS", encontrado: true,
        nombre: row[1] ? row[1].toString() : "Sin Nombre",
        cedula: cedulaFila,
        cargo: row[3] ? row[3].toString() : "",
        fechaIngreso: fechaIng,
        sueldoBase: limpiarNumero(row[5]),
        ayudaFamiliar: limpiarNumero(row[6]),
        frecuencia: row[7] ? row[7].toString() : "",
        estado: row[8] ? row[8].toString() : "",
        deudaPendiente: limpiarNumero(row[9] || 0),
        bonoAlimenticio: limpiarNumero(row[10] || 0),
        fechaEgreso: row[11] ? row[11].toString().substring(0, 10) : "",
             adicionales: adicionales,
      remanentePrestacionesUsd: obtenerRemanentePrestaciones_(cedulaFila)
    };
      resultados.push(itemTrabajador);
    }
  }

  if (resultados.length > 0) {
    var respuesta = {};
    for (var k in resultados[0]) {
      respuesta[k] = resultados[0][k];
    }
    respuesta.resultados = resultados;
    return respuesta;
  }

  return { status: "SUCCESS", encontrado: false, debug: "Trabajador no encontrado" };
}

// ============================================================================
// 4. CONSULTAS
// ============================================================================

function obtenerConsultasConFecha(params) {
  var fechaDesde = "";
  var fechaHasta = "";
  if (params) {
    fechaDesde = (params.fechaDesde || params.fecha || params.date || "").toString().trim();
    fechaHasta = (params.fechaHasta || params.fecha || params.date || fechaDesde).toString().trim();
  }
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("HISTORIAL");
  if (!sheet) return { status: "ERROR", mensaje: "Falta HISTORIAL", movimientos: [], gastos: [], totalEgresos: 0, totalNomina: 0, totalVentas: 0 };

  var movimientos = [];
  var gastos = [];
  var totalEgresos = 0.0, totalNomina = 0.0, totalVentas = 0.0, totalComisiones = 0.0;
  var resumenCat = {}, resumenTipo = {};
  var tz = "America/Caracas";

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var data = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0) continue;

      var f = _normalizarFecha(row[1], tz);

      var enRango = false;
      if (fechaDesde === "" && fechaHasta === "") enRango = true;
      else if (f >= fechaDesde && f <= fechaHasta) enRango = true;

      if (enRango) {
        var tipo = row[2] ? row[2].toString().toUpperCase() : "OPERACION";
        var monto = limpiarNumero(row[5]);
        var montoNeto = limpiarNumero(row[7]);
        var comision = limpiarNumero(row[8]);
        var categoria = row[12] ? row[12].toString() : "";
        var monedaVal = row[6] ? row[6].toString() : "BS";

        var tasaVal = (row[16] !== undefined && row[16] !== "") ? limpiarNumero(row[16]) : limpiarNumero(row[10]);
        var fuenteTasaVal = row[17] ? row[17].toString() : (tasaVal > 0 ? "BCV" : "");
        var montoBsVal = (row[18] !== undefined && row[18] !== "") ? limpiarNumero(row[18]) : ((monedaVal === "USD" || monedaVal === "USDT") ? monto * tasaVal : monto);

        var mov = {
          idTx: idTx, fecha: f, tipo: tipo,
          origen: row[3] ? row[3].toString() : "",
          destino: row[4] ? row[4].toString() : "",
          monto: monto, moneda: monedaVal,
          montoNeto: montoNeto, comision: comision,
          concepto: row[9] ? row[9].toString() : "",
          tasaUsd: limpiarNumero(row[10]),
          tasaUsdt: limpiarNumero(row[11]),
          tasa: tasaVal,
          fuenteTasa: fuenteTasaVal,
          montoBs: montoBsVal,
          categoria: categoria
        };
        movimientos.push(mov);

        var montoEqBs = montoBsVal > 0 ? montoBsVal : monto;
        if ((tipo.indexOf("EGRESO") !== -1 || tipo.indexOf("GASTO") !== -1 || tipo.indexOf("CARGO") !== -1) && categoria !== "PRESTAMO_TRABAJADOR" && categoria !== "PRESTAMO" && tipo !== "PRESTAMO") {
          totalEgresos += montoEqBs; gastos.push(mov);
        } else if (tipo.indexOf("NOMINA") !== -1 || tipo.indexOf("PAGO_NOMINA") !== -1 || tipo.indexOf("LIQUIDACION") !== -1) {
          totalNomina += montoEqBs; gastos.push(mov);
        } else if (tipo.indexOf("VENTA") !== -1 || tipo.indexOf("CIERRE") !== -1) {
          totalVentas += montoNeto;
        }
        if (comision > 0) totalComisiones += comision;
        if (categoria !== "") {
          if (!resumenCat[categoria]) resumenCat[categoria] = 0;
          resumenCat[categoria] += montoEqBs;
        }
        if (!resumenTipo[tipo]) resumenTipo[tipo] = 0;
        resumenTipo[tipo] += montoEqBs;
      }
    }
  }

  var arrCat = [];
  for (var c in resumenCat) arrCat.push({ categoria: c, totalBs: resumenCat[c] });
  var arrTipo = [];
  for (var t in resumenTipo) arrTipo.push({ tipo: t, totalBs: resumenTipo[t] });

  var difCambiaria = null;
  if (fechaDesde !== "") {
    difCambiaria = calcularDiferenciaCambiariaDia(fechaDesde, totalVentas);
  }

  return {
    status: "SUCCESS", movimientos: movimientos, gastos: gastos,
    totales: { registros: movimientos.length, egresos: totalEgresos, nomina: totalNomina, ventas: totalVentas, comisiones: totalComisiones },
    resumenPorCategoria: arrCat, resumenPorTipo: arrTipo,
    totalEgresos: totalEgresos, totalNomina: totalNomina, totalVentas: totalVentas,
    diferenciaCambiaria: difCambiaria
  };
}

// ============================================================================
// 5. CÁLCULO DIFERENCIA CAMBIARIA
// ============================================================================

function calcularDiferenciaCambiariaDia(fechaCierre, montoBsVendido) {
  if (!fechaCierre || montoBsVendido <= 0) return null;

  var tasaCierre = obtenerTasaPorFecha(fechaCierre);
  if (!tasaCierre || !tasaCierre.BCV) return null;

  var diaSiguiente = obtenerDiaSiguienteHabil(fechaCierre);
  var tasaAcred = obtenerTasaPorFecha(diaSiguiente);

  var valorCierre = montoBsVendido / tasaCierre.BCV;
  var valorAcred = null;
  var difAcred = null;

  if (tasaAcred && tasaAcred.BCV) {
    valorAcred = montoBsVendido / tasaAcred.BCV;
    difAcred = valorAcred - valorCierre;
  }

  return {
    fechaCierre: fechaCierre,
    fechaAcreditacion: diaSiguiente,
    montoBsVendido: montoBsVendido,
    tasaCierre: tasaCierre.BCV,
    tasaAcreditacion: tasaAcred ? tasaAcred.BCV : 0,
    valorCierre: valorCierre,
    valorAcreditacion: valorAcred || 0,
    diferenciaUSD: difAcred || 0,
    diferenciaPct: valorCierre > 0 ? ((difAcred || 0) / valorCierre * 100) : 0
  };
}

function guardarDiferenciaCambiaria(idCierre, fechaCierre, montoBs) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("DIFERENCIAS_CAMBIARIAS");
  if (!sheet) return null;

  var calc = calcularDiferenciaCambiariaDia(fechaCierre, montoBs);
  if (!calc) return null;

  sheet.appendRow([
    idCierre,
    fechaCierre,
    montoBs,
    calc.tasaCierre,
    calc.tasaAcreditacion,
    calc.valorCierre,
    calc.valorAcreditacion,
    calc.diferenciaUSD
  ]);

  return calc;
}

// ============================================================================
// 6. CIERRE DE JORNADA
// ============================================================================

function registrarCierreJornada(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetCierres = ss.getSheetByName("HISTORIAL_CIERRES");

  if (!sheetHistorial) return { status: "ERROR", mensaje: "No existe HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "No existe SALDOS" };

  var fechaOpStr = (payload.fechaOperativa || payload.fechaOperacion || "").toString().trim();
  var fechaCierre = new Date();
  if (fechaOpStr !== "") {
    try {
      var fp = new Date(fechaOpStr + "T12:00:00");
      if (!isNaN(fp.getTime())) fechaCierre = fp;
    } catch (e) {}
  }
  var fechaOp = Utilities.formatDate(fechaCierre, "America/Caracas", "yyyy-MM-dd");

  var histCheckCierre = sheetHistorial.getDataRange().getValues();
  for (var hc2 = 1; hc2 < histCheckCierre.length; hc2++) {
    var tipoHC2 = (histCheckCierre[hc2][2] || "").toString().toUpperCase();
    var fechaHC2 = _normalizarFecha(histCheckCierre[hc2][1], "America/Caracas");

    if (fechaHC2 === fechaOp && tipoHC2.indexOf("CIERRE") === 0) {
      return {
        status: "ERROR",
        mensaje: "Ya existe un cierre registrado para la fecha " + fechaOp + ". No se puede duplicar."
      };
    }
  }

  var tasaBCV = _r2(limpiarNumero(payload.tasaUSD || payload.tasaBCV || obtenerTasa(fechaOp, "BCV")));
  var tasaUSDT = _r2(limpiarNumero(payload.tasaUSDT || obtenerTasa(fechaOp, "USDT")));

  var idempotenciaKey = (payload.idempotenciaKey || "").toString().trim();
  if (idempotenciaKey !== "") {
    var inicioBusqueda = histCheckCierre.length > 100 ? histCheckCierre.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheckCierre.length; hi++) {
      var conceptoFila = histCheckCierre[hi][9] ? histCheckCierre[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheckCierre[hi][0].toString(),
          mensaje: "Cierre ya registrado (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idCierre = "CJ-" + Utilities.formatDate(fechaCierre, "America/Caracas", "yyyyMMdd") + "-" + Math.floor(Math.random() * 900 + 100);
  var marcaIdemp = idempotenciaKey !== "" ? " | IDEMP:" + idempotenciaKey : "";

  var itemsArray = [];
  if (Array.isArray(payload.bancos)) {
    for (var bi = 0; bi < payload.bancos.length; bi++) {
      var b = payload.bancos[bi];
      if (!b) continue;
      var ctaB = b.cuenta || b.nombreCuenta || b.nombre || "";
      var brutoB = _r2(limpiarNumero(b.montoBruto !== undefined ? b.montoBruto : (b.bruto !== undefined ? b.bruto : (b.monto || b.punto || 0))));
      var comB = _r2(limpiarNumero(b.comision !== undefined ? b.comision : 0));
      var monB = (b.moneda || monedaDeCuenta(ctaB)).toString().toUpperCase().trim();
      if (ctaB && (brutoB > 0 || comB > 0)) {
        itemsArray.push({
          cuenta: ctaB, punto: brutoB, pagoMovil: 0, comision: comB, moneda: monB
        });
      }
    }
  } else {
    var desglose = payload.desglose || payload.cuentasDesglose || payload.partidas || null;
    if (typeof desglose === "string") {
      try { desglose = JSON.parse(desglose); } catch (e) { desglose = null; }
    }
    if (Array.isArray(desglose)) {
      for (var di = 0; di < desglose.length; di++) {
        var itemD = desglose[di];
        if (!itemD) continue;
        var ctaD = itemD.cuenta || itemD.nombre || "";
        var pD = _r2(limpiarNumero(itemD.punto || itemD.montoBruto || itemD.monto || 0));
        var pmD = _r2(limpiarNumero(itemD.pagoMovil || 0));
        var comD = _r2(limpiarNumero(itemD.comision || 0));
        var monD = (itemD.moneda || monedaDeCuenta(ctaD)).toString().toUpperCase().trim();
        if (ctaD && (pD > 0 || pmD > 0 || comD > 0)) {
          itemsArray.push({
            cuenta: ctaD, punto: pD, pagoMovil: pmD, comision: comD, moneda: monD
          });
        }
      }
    } else if (desglose && typeof desglose === "object") {
      for (var nombreCuenta in desglose) {
        var itemObj = desglose[nombreCuenta];
        var punto = 0, pagoMovil = 0, comisionObj = 0;
        var c1Activa = false, c1Pct = 0.25;
        var c2Activa = false, c2Pct = 0.75;
        var monedaItem = monedaDeCuenta(nombreCuenta);

        if (typeof itemObj === "object" && itemObj !== null) {
          punto = _r2(limpiarNumero(itemObj.punto || itemObj.montoBruto || 0));
          pagoMovil = _r2(limpiarNumero(itemObj.pagoMovil || 0));
          comisionObj = _r2(limpiarNumero(itemObj.comision || 0));
          c1Activa = itemObj.comision1Activa === true;
          c1Pct = _r2(limpiarNumero(itemObj.comision1Porcentaje || 0.25));
          c2Activa = itemObj.comision2Activa === true;
          c2Pct = _r2(limpiarNumero(itemObj.comision2Porcentaje || 0.75));
          if (itemObj.moneda) monedaItem = itemObj.moneda.toString().toUpperCase().trim();
        } else {
          punto = _r2(limpiarNumero(itemObj));
        }

        if (punto > 0 || pagoMovil > 0 || comisionObj > 0) {
          itemsArray.push({
            cuenta: nombreCuenta, punto: punto, pagoMovil: pagoMovil,
            comision: comisionObj, moneda: monedaItem,
            c1Activa: c1Activa, c1Pct: c1Pct, c2Activa: c2Activa, c2Pct: c2Pct
          });
        }
      }
    }
  }

  if (itemsArray.length === 0) {
    return { status: "ERROR", mensaje: "No hay montos válidos para registrar en el cierre." };
  }

  var filasHistorial = [];
  var totalComisiones = 0;
  var totalNeto = 0;
  var totalEquivalenteBs = 0;

  for (var k = 0; k < itemsArray.length; k++) {
    var it = itemsArray[k];
    var comision = it.comision;
    var netoPunto = it.punto;

    if (comision <= 0 && (it.c1Activa || it.c2Activa)) {
      if (it.c1Activa) {
        var t1 = it.c1Pct / 100;
        var a1 = netoPunto;
        netoPunto = _r2(netoPunto * (1 - t1));
        comision = _r2(comision + (a1 - netoPunto));
      }
      if (it.c2Activa) {
        var t2 = it.c2Pct / 100;
        var a2 = netoPunto;
        netoPunto = _r2(netoPunto * (1 - t2));
        comision = _r2(comision + (a2 - netoPunto));
      }
    } else if (comision > 0) {
      netoPunto = _r2(it.punto - comision);
    }

    var totalCuenta = _r2(netoPunto + it.pagoMovil);
    actualizarSaldoEnHojaSaldos(sheetSaldos, it.cuenta, totalCuenta, true);

    var tasaItem = it.moneda === "USDT" ? tasaUSDT : (it.moneda === "USD" ? tasaBCV : 1.0);
    var fuenteItem = it.moneda === "USDT" ? "USDT" : "BCV";
    var equivBsItem = (it.moneda === "BS") ? (it.punto + it.pagoMovil) : _r2((it.punto + it.pagoMovil) * tasaItem);
    totalEquivalenteBs = _r2(totalEquivalenteBs + equivBsItem);

    if (it.punto > 0) {
      var idTxPos = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var montoBsPos = (it.moneda === "BS") ? netoPunto : _r2(netoPunto * tasaItem);
      var comBsPos = (it.moneda === "BS") ? comision : _r2(comision * tasaItem);
      filasHistorial.push([
        idTxPos, fechaCierre, "CIERRE_POS", "Cierre Jornada", it.cuenta,
        netoPunto, it.moneda, montoBsPos, comBsPos,
        "CIERRE POS - " + it.cuenta + " | Bruto: " + it.punto.toFixed(2) + ", Com: " + comision.toFixed(2) + ", Neto: " + netoPunto.toFixed(2) + marcaIdemp,
        tasaBCV, tasaUSDT,
        "VENTAS",
        "S", "ACUMULADO", idCierre,
        tasaItem, fuenteItem, montoBsPos
      ]);
    }

    if (it.pagoMovil > 0) {
      var idTxPm = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var equivPm = (it.moneda === "BS") ? it.pagoMovil : _r2(it.pagoMovil * tasaItem);
      filasHistorial.push([
        idTxPm, fechaCierre, "CIERRE_PAGO_MOVIL", "Cierre Jornada", it.cuenta,
        it.pagoMovil, it.moneda, equivPm, 0,
        "CIERRE PAGO MÓVIL - " + it.cuenta + " | Monto: " + it.pagoMovil.toFixed(2) + marcaIdemp,
        tasaBCV, tasaUSDT, "VENTAS",
        "S", "ACUMULADO", idCierre,
        tasaItem, fuenteItem, equivPm
      ]);
    }

    totalNeto = _r2(totalNeto + totalCuenta);
    totalComisiones = _r2(totalComisiones + comision);
  }

  var lastHRow = sheetHistorial.getLastRow();
  var targetRow = lastHRow === 0 ? 1 : lastHRow + 1;
  sheetHistorial.getRange(targetRow, 1, filasHistorial.length, filasHistorial[0].length).setValues(filasHistorial);

  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var ventaTotal = _r2(limpiarNumero(payload.ventaTotal !== undefined ? payload.ventaTotal : (payload.ventaEsperadaBs || payload.ventaTotalBs || 0)));

  if (payload.gastosVenta && Array.isArray(payload.gastosVenta)) {
    var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
    var dataT = sheetTrab ? sheetTrab.getDataRange().getValues() : [];

    for (var g = 0; g < payload.gastosVenta.length; g++) {
      var gasto = payload.gastosVenta[g];
      var montoGasto = limpiarNumero(gasto.monto || 0);
      if (montoGasto <= 0) continue;

      var cuentaGasto = gasto.cuenta || "Caja Efectivo Bs";
      var catGasto = gasto.categoria || "OPERATIVO";
      var origenF = gasto.afectaCuadre ? "VENTA_DIA" : "ACUMULADO";
      var idTxGasto = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);

      if (!isNaN(cuentaGasto) || cuentaGasto.toString().toUpperCase().indexOf("GASTO") !== -1 || cuentaGasto.toString().trim() === "") {
        cuentaGasto = "Caja Efectivo Bs";
      }

      var conGasto = gasto.concepto || "Gasto del cierre";
      if (catGasto === "PRESTAMO_TRABAJADOR" && gasto.cedula) {
        conGasto += " · (V-" + gasto.cedula + ")";
      }

      var monedaGasto = monedaDeCuenta(cuentaGasto);
      var tasaGasto = monedaGasto === "USDT" ? tasaUSDT : (monedaGasto === "USD" ? tasaBCV : 1.0);
      var fuenteGasto = monedaGasto === "USDT" ? "USDT" : "BCV";
      var montoNativoGasto = (monedaGasto === "BS") ? _r2(montoGasto) : _r2(montoGasto / tasaGasto);

      sheetHistorial.appendRow([
        idTxGasto, fechaCierre, "EGRESO", cuentaGasto, catGasto,
        montoNativoGasto, monedaGasto, _r2(montoGasto), 0, conGasto,
        tasaBCV, tasaUSDT, catGasto, "N", origenF, idCierre,
        tasaGasto, fuenteGasto, _r2(montoGasto)
      ]);

      actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaGasto, montoNativoGasto, false);

      if (catGasto === "PRESTAMO_TRABAJADOR" && gasto.cedula) {
        var cedulaClean = gasto.cedula.toString().replace(/[^0-9]/g, "");
        var montoUSD = tasaBCV > 0 ? _r2(montoGasto / tasaBCV) : 0;

        for (var t = 1; t < dataT.length; t++) {
          var cedFila = (dataT[t][2] || dataT[t][0] || "").toString().replace(/[^0-9]/g, "");
          if (cedFila === cedulaClean) {
            var deudaActual = limpiarNumero(dataT[t][9] || 0);
            var nuevaDeuda = _r2(deudaActual + montoUSD);
            sheetTrab.getRange(t + 1, 10).setValue(nuevaDeuda);
            break;
          }
        }
      }
    }
  }

  var descuadreFlutter = _r2(limpiarNumero(payload.descuadreBs !== undefined ? payload.descuadreBs : (payload.descuadre || 0)));
  if (Math.abs(descuadreFlutter) <= 50.00) {
    descuadreFlutter = 0.00;
  }

  var descuadreBs = descuadreFlutter;
  var estadoCierre = descuadreBs < 0 ? "FALTANTE" : "CERRADO";

  if (sheetCierres) {
    var totalCobradoUSD = tasaBCV > 0 ? _r2(totalEquivalenteBs / tasaBCV) : 0;
    sheetCierres.appendRow([
      idCierre, fechaCierre,
      _r2(limpiarNumero(payload.montoVentaUSD || payload.ventaTotalUsd || 0)),
      ventaTotal,
      _r2(limpiarNumero(payload.ventaUSDT || 0)),
      totalEquivalenteBs,
      totalCobradoUSD,
      descuadreBs,
      estadoCierre,
      (payload.observacion || "") + marcaIdemp,
      tasaBCV, tasaUSDT
    ]);
  }

  if (Math.abs(descuadreBs) > 50.00) {
    var esFaltante = descuadreBs < 0;
    var montoAuto = Math.abs(descuadreBs);
    var categoriaAudit = esFaltante ? "FALTANTE_CIERRE" : "SOBRANTE_CIERRE";
    var observacion = (payload.observacion || "").toString().trim();
    if (observacion === "") observacion = esFaltante ? "Faltante no justificado" : "Sobrante no justificado";

    var idTxAuto = "TX-AUDIT-" + Math.floor(Math.random() * 900000000 + 100000000);
    var conceptoAuto = "AUDITORÍA: " + categoriaAudit.replace("_", " ") + " de " + montoAuto.toFixed(2) + " Bs (Cierre " + idCierre + ") | Motivo: " + observacion + " | NO AFECTA SALDO";

    sheetHistorial.appendRow([
      idTxAuto, fechaCierre, "OBSERVACION", "SISTEMA_AUDITORIA", "AJUSTE_CIERRE",
      0, "BS", 0, 0,
      conceptoAuto,
      tasaBCV, tasaUSDT, categoriaAudit, "N", "ACUMULADO", idCierre,
      tasaBCV, "BCV", 0
    ]);
  }

  try {
    guardarDiferenciaCambiaria(idCierre, fechaHoy, totalEquivalenteBs);
  } catch (e) {}

  return {
    status: "SUCCESS", exito: true, mensaje: "Cierre procesado correctamente",
    idCierre: idCierre, filas: filasHistorial.length,
    totalNeto: totalNeto, totalComisiones: totalComisiones
  };
}

// ============================================================================
// 7. SALDOS, AUDITORÍA Y CONCILIACIÓN
// ============================================================================

function actualizarSaldoEnHojaSaldos(param1, param2, param3, param4) {
  var sheetSaldos, cuentaId, delta;

  if (typeof param1 === "object" && param1 !== null && typeof param1.getName === "function") {
    sheetSaldos = param1;
    cuentaId = param2;
    var monto = _r2(limpiarNumero(param3 || 0));
    var esSuma = param4 !== false;
    delta = esSuma ? monto : -monto;
  } else {
    var ss = obtenerSpreadsheet();
    sheetSaldos = ss.getSheetByName("SALDOS");
    cuentaId = param1;
    delta = _r2(limpiarNumero(param2 || 0));
  }

  if (!sheetSaldos) {
    var ss2 = obtenerSpreadsheet();
    sheetSaldos = ss2.getSheetByName("SALDOS");
  }
  if (!sheetSaldos) throw new Error("Hoja SALDOS no encontrada");

  cuentaId = (cuentaId || "").toString().trim();
  if (!cuentaId) throw new Error("Nombre de cuenta inválido");

  var lastRow = sheetSaldos.getLastRow();
  var data = lastRow >= 2 ? sheetSaldos.getRange(2, 1, lastRow - 1, 2).getValues() : [];
  var targetRow = -1;
  var saldoActual = 0;
  var keyCleanBuscada = cuentaId.toUpperCase().replace(/[_ ]/g, "");

  for (var i = 0; i < data.length; i++) {
    var ctaFila = data[i][0] ? data[i][0].toString().trim() : "";
    var keyCleanFila = ctaFila.toUpperCase().replace(/[_ ]/g, "");
    if (keyCleanFila === keyCleanBuscada) {
      targetRow = i + 2;
      saldoActual = _r2(limpiarNumero(data[i][1]));
      break;
    }
  }

  var nuevoSaldo = _r2(saldoActual + delta);

  if (targetRow !== -1) {
    sheetSaldos.getRange(targetRow, 2).setValue(nuevoSaldo);
  } else {
    throw new Error("La cuenta '" + cuentaId + "' no existe en la hoja SALDOS. Operación abortada para no crear fantasmas.");
  }

  return nuevoSaldo;
}

function _extraerDatosCompraDivisa_(mov) {
  var concepto = (mov.concepto || "").toString();
  var monedaMov = (mov.moneda || "BS").toString().toUpperCase().trim();
  var origInfo = buscarCuenta(mov.origen || "");
  var destInfo = buscarCuenta(mov.destino || "");
  var montoRaw = _r2(mov.monto || 0);
  var montoNeto = _r2(mov.montoNeto || 0);

  // En filas históricas con MONEDA != BS: col F (monto) guardó la divisa y col H (montoNeto) los Bs.
  // Validar origInfo.moneda === "BS" evita romper un canje inverso (USD/USDT -> BS).
  var debitoOrigen = (origInfo.moneda === "BS" && monedaMov !== "BS" && montoNeto > 0)
    ? montoNeto
    : montoRaw;

  var tasa = _r2(mov.tasaUSD || mov.tasa || 0);
  var montoDivisa = 0;

  // Captura "... 20.00 a tasa ..." o "... 20.00 USDT a tasa ..."
  var mTasa = concepto.match(/([\d.,]+)(?:\s+[A-Z]{2,5})?\s+a\s+tasa/i);
  // Captura "Compra 20.00 USDT ..." o "Compra de 20.00 ..."
  var mCompra = concepto.match(/Compra(?:\s+de)?\s+([\d.,]+)(?:\s+[A-Z]{2,5})?/i);

  if (mTasa) {
    montoDivisa = _r2(limpiarNumero(mTasa[1]));
  } else if (mCompra) {
    montoDivisa = _r2(limpiarNumero(mCompra[1]));
  } else if (monedaMov !== "BS" && destInfo.moneda !== "BS" && montoRaw > 0) {
    montoDivisa = montoRaw;
  } else if (tasa > 0 && debitoOrigen > 0) {
    montoDivisa = _r2(debitoOrigen / tasa);
  }

  return { debitoOrigen: debitoOrigen, montoDivisa: montoDivisa };
}

function _obtenerCuentasDeMovimiento(mov) {
  var tipo = (mov.tipo || "").toUpperCase();
  var deltas = [];

  if (tipo.indexOf("COMPRA_DIVISA") === 0) {
    var cd = _extraerDatosCompraDivisa_(mov);
    if (mov.origen && mov.origen !== "CRUCE_DEUDA") {
      deltas.push({ cuenta: mov.origen, delta: -cd.debitoOrigen });
    }
    if (mov.destino && cd.montoDivisa > 0) {
      deltas.push({ cuenta: mov.destino, delta: +cd.montoDivisa });
    }
    return deltas;
  }

  if (tipo.indexOf("CIERRE_POS") === 0 || tipo.indexOf("CIERRE_PAGO_MOVIL") === 0 || tipo.indexOf("CIERRE") === 0) {
    if (mov.destino) {
      deltas.push({ cuenta: mov.destino, delta: +_r2(mov.monto) });
    }
    return deltas;
  }

  if (tipo.indexOf("GASTO") === 0 || tipo.indexOf("EGRESO") === 0 || tipo.indexOf("CARGO") === 0 || tipo.indexOf("FALTANTE") === 0 || tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 || tipo.indexOf("PRESTAMO") === 0) {
    var montoTotal = _r2(mov.monto);
    var comisionTotal = _r2(mov.comision || 0);
    var esNomina = (tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0);
    if (mov.origen && mov.origen !== "VARIAS" && mov.origen !== "Gastos Bancarios" && mov.origen !== "CRUCE_DEUDA") {
      var comApl = 0;
      if (!esNomina && comisionTotal > 0) {
        var ctaInfo = buscarCuenta(mov.origen);
        comApl = comisionTotal;
        if (ctaInfo.moneda === "USD" && mov.tasaUSD > 0) comApl = comApl / mov.tasaUSD;
        else if (ctaInfo.moneda === "USDT" && mov.tasaUSDT > 0) comApl = comApl / mov.tasaUSDT;
      }
      deltas.push({ cuenta: mov.origen, delta: -_r2(montoTotal + comApl) });
    }
    if (tipo.indexOf("GASTO") === 0 && mov.origen === "Gastos Bancarios") {
      deltas.push({ cuenta: "Gastos Bancarios", delta: +montoTotal });
    }
    return deltas;
  }

  if (tipo.indexOf("INGRESO") === 0 || tipo.indexOf("SOBRANTE") === 0) {
    if (mov.destino && mov.destino !== "VARIAS") {
      deltas.push({ cuenta: mov.destino, delta: +_r2(mov.monto) });
    }
    return deltas;
  }

  if (tipo.indexOf("TRASPASO") === 0) {
    var matchE = (mov.concepto || "").match(/Enviado:\s*([\d.,]+)/i);
    var matchR = (mov.concepto || "").match(/Recibido:\s*([\d.,]+)/i);
    var matchC = (mov.concepto || "").match(/Com:\s*([\d.,]+)/i);

    var enviado = matchE ? _r2(limpiarNumero(matchE[1])) : _r2(mov.monto);
    var recibido = matchR ? _r2(limpiarNumero(matchR[1])) : _r2(mov.montoNeto > 0 ? mov.montoNeto : mov.monto);
    var comision = 0;
    if (matchC) {
      comision = _r2(limpiarNumero(matchC[1]));
    } else if (mov.comision > 0) {
      var ctaOrigInfo = buscarCuenta(mov.origen);
      comision = _r2(mov.comision);
      if (ctaOrigInfo.moneda === "USD" && mov.tasaUSD > 0) comision = _r2(comision / mov.tasaUSD);
      else if (ctaOrigInfo.moneda === "USDT" && mov.tasaUSDT > 0) comision = _r2(comision / mov.tasaUSDT);
    }

    if (mov.origen) deltas.push({ cuenta: mov.origen, delta: -_r2(enviado + comision) });
    if (mov.destino) deltas.push({ cuenta: mov.destino, delta: +recibido });
    return deltas;
  }

  return deltas;
}

function auditarIntegridadSaldos(dryRun) {
  if (dryRun === undefined) dryRun = true;

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");

  if (!sheetSaldos || !sheetHist) {
    return { status: "ERROR", mensaje: "Faltan pestañas SALDOS o HISTORIAL" };
  }

  var saldosSistema = {};
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var i = 0; i < dataS.length; i++) {
      var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
      if (cta) saldosSistema[cta] = _r2(limpiarNumero(dataS[i][1]));
    }
  }

  var saldosTeoricos = {};
  for (var c in saldosSistema) {
    saldosTeoricos[c] = 0;
  }

  var lastH = sheetHist.getLastRow();
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var j = 0; j < dataH.length; j++) {
      var row = dataH[j];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

      var tipo = row[2] ? row[2].toString().toUpperCase() : "";
      if (tipo === "OBSERVACION") continue;

      var origen = row[3] ? row[3].toString().trim() : "";
      var destino = row[4] ? row[4].toString().trim() : "";
      var monto = _r2(limpiarNumero(row[5]));
      var moneda = row[6] ? row[6].toString().toUpperCase().trim() : "BS";
      var montoBs = _r2(limpiarNumero(row[7]));
      var comision = _r2(limpiarNumero(row[8]));
      var concepto = row[9] ? row[9].toString() : "";
      var tasa = _r2(limpiarNumero(row[10]));

      var mov = {
        tipo: tipo,
        origen: origen,
        destino: destino,
        monto: monto,
        moneda: moneda,
        montoNeto: montoBs,
        comision: comision,
        concepto: concepto,
        tasa: tasa,
        tasaUSD: tasa,
        tasaUSDT: _r2(limpiarNumero(row[11]))
      };

      var deltas = _obtenerCuentasDeMovimiento(mov);
      for (var k = 0; k < deltas.length; k++) {
        var itemDelta = deltas[k];
        var ctaKey = itemDelta.cuenta;
        if (!ctaKey) continue;

        var ctaEncontrada = null;
        var keyCleanBuscada = ctaKey.toUpperCase().replace(/[_ ]/g, "");
        for (var cNombre in saldosTeoricos) {
          if (cNombre.toUpperCase().replace(/[_ ]/g, "") === keyCleanBuscada) {
            ctaEncontrada = cNombre;
            break;
          }
        }

        if (!ctaEncontrada) {
          ctaEncontrada = ctaKey;
          saldosTeoricos[ctaEncontrada] = 0;
        }

        saldosTeoricos[ctaEncontrada] = _r2(saldosTeoricos[ctaEncontrada] + itemDelta.delta);
      }
    }
  }

  var discrepancias = [];
  var todasCuentasMap = {};
  for (var c1 in saldosSistema) todasCuentasMap[c1] = true;
  for (var c2 in saldosTeoricos) todasCuentasMap[c2] = true;

  for (var ctaNombre in todasCuentasMap) {
    var sSis = saldosSistema[ctaNombre] !== undefined ? saldosSistema[ctaNombre] : 0;
    var sTeor = saldosTeoricos[ctaNombre] !== undefined ? _r2(saldosTeoricos[ctaNombre]) : 0;
    var diff = _r2(sSis - sTeor);

    if (Math.abs(diff) > 0.01) {
      discrepancias.push({
        cuenta: ctaNombre,
        saldoSistema: sSis,
        saldoTeorico: sTeor,
        diferencia: diff
      });
    }
  }

  // ═══ FIX V244: respeta el parámetro dryRun real ═══
  var reporte = {
    status: discrepancias.length === 0 ? "SUCCESS" : "ALERTA_DISCREPANCIA",
    dryRun: dryRun,
    discrepanciasCount: discrepancias.length,
    discrepancias: discrepancias,
    mensaje: discrepancias.length === 0
      ? "Auditoría de integridad de saldos: 0 discrepancias detectadas. Saldos 100% íntegros."
      : "ALERTA: Se detectaron " + discrepancias.length + " discrepancia(s) entre HISTORIAL y SALDOS. Modo dryRun=" + dryRun + " (sin modificaciones realizadas en esta versión)."
  };

  Logger.log(JSON.stringify(reporte));
  return reporte;
}

function _normalizarMonedaConciliacion(monedaRaw) {
  var m = (monedaRaw || "BS").toString().toUpperCase().trim();
  if (m === "$" || m === "USD" || m === "DOLAR" || m === "DÓLAR") return "USD";
  if (m === "₮" || m === "USDT") return "USDT";
  if (m === "€" || m === "EUR") return "EUR";
  return "BS";
}

function _getConfigConciliacion() {
  var props = PropertiesService.getScriptProperties();
  return {
    cap: parseFloat(props.getProperty("CONCILIACION_UMBRAL_TOPE") || "10000"),
    revision: parseFloat(props.getProperty("CONCILIACION_UMBRAL_REVISION") || "1000")
  };
}

function _calcularUmbralEfectivo(saldoSistemaBs) {
  var cfg = _getConfigConciliacion();
  var umbralAbs = 50.0;
  var umbralRel = Math.abs(saldoSistemaBs) * 0.001;
  return Math.min(Math.max(umbralAbs, umbralRel), cfg.cap);
}

function _clasificarDiferencias(diferencias, monedas, tasaUSD, tasaUSDT) {
  var cfg = _getConfigConciliacion();
  var autoAjustables = [];
  var incidentes = [];

  for (var i = 0; i < diferencias.length; i++) {
    var d = diferencias[i];
    var monRaw = monedas[d.cuenta] || monedaDeCuenta(d.cuenta) || "BS";
    var monIso = _normalizarMonedaConciliacion(monRaw);
    var tasaConv = 1;
    if (monIso === "USD" && tasaUSD > 0) tasaConv = tasaUSD;
    else if (monIso === "USDT" && tasaUSDT > 0) tasaConv = tasaUSDT;

    var saldoSistemaBs = Math.abs(d.enSistema) * tasaConv;
    var diffBs = Math.abs(d.diferencia) * tasaConv;
    var umbralEfectivoBs = _calcularUmbralEfectivo(saldoSistemaBs);

    var item = {
      cuenta: d.cuenta,
      enSistema: d.enSistema,
      enReal: d.enReal,
      diferencia: d.diferencia,
      moneda: monIso,
      diffBs: diffBs,
      umbralEfectivoBs: umbralEfectivoBs,
      requiereRevision: diffBs > cfg.revision
    };

    if (diffBs <= umbralEfectivoBs) {
      autoAjustables.push(item);
    } else {
      incidentes.push(item);
    }
  }
  return { autoAjustables: autoAjustables, incidentes: incidentes };
}

function _conciliacionYaProcesada(idempotenciaKey) {
  if (!idempotenciaKey) return null;
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("AUDIT_LOG");
  if (!sheet) return null;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var data = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
  for (var i = 0; i < data.length; i++) {
    var keyFila = data[i][2] ? data[i][2].toString().trim() : "";
    if (keyFila !== idempotenciaKey) continue;
    var accion = data[i][1] ? data[i][1].toString() : "";
    if (accion.indexOf("CONCILIACION") === -1 && accion.indexOf("AUTO_AJUSTE") === -1) continue;
    return {
      accion: accion,
      estado: data[i][8] ? data[i][8].toString() : "",
      cuenta: data[i][7] ? data[i][7].toString() : "",
      montoDiff: data[i][6] || 0,
      moneda: data[i][9] ? data[i][9].toString() : ""
    };
  }
  return null;
}

function _registrarIncidenteAUDIT(incidente, idempotenciaKey) {
  try {
    var ss = obtenerSpreadsheet();
    var sheet = ss.getSheetByName("AUDIT_LOG");
    if (!sheet) return;
    sheet.appendRow([
      new Date(),
      "INCIDENTE_CONCILIACION",
      idempotenciaKey,
      "", "",
      "Diferencia " + incidente.diferencia.toFixed(2) + " " + incidente.moneda +
        " excede umbral " + incidente.umbralEfectivoBs.toFixed(2) + " Bs",
      incidente.diferencia,
      incidente.cuenta,
      "INCIDENTE_PENDIENTE",
      incidente.moneda
    ]);
  } catch (e) { Logger.log("Error AUDIT_LOG incidente: " + e); }
}

function _registrarAutoAjusteAUDIT(auto, idempotenciaKey, idTx) {
  try {
    var ss = obtenerSpreadsheet();
    var sheet = ss.getSheetByName("AUDIT_LOG");
    if (!sheet) return;
    var estado = auto.requiereRevision ? "AUTO_AJUSTADO_REVISAR" : "AUTO_AJUSTADO";
    sheet.appendRow([
      new Date(),
      "AUTO_AJUSTE_CONCILIACION",
      idempotenciaKey,
      idTx, "",
      "Diferencia " + auto.diferencia.toFixed(2) + " " + auto.moneda +
        " dentro de umbral " + auto.umbralEfectivoBs.toFixed(2) + " Bs",
      auto.diferencia,
      auto.cuenta,
      estado,
      auto.moneda
    ]);
  } catch (e) { Logger.log("Error AUDIT_LOG auto-ajuste: " + e); }
}

function actualizarSaldosYTasas(payload) {
  var ss = obtenerSpreadsheet();
  var resultado = { status: "SUCCESS", actualizados: { tasas: 0, saldos: 0 } };
  var key = (payload.idempotenciaKey || "").toString().trim();

  if (key !== "") {
    var prev = _conciliacionYaProcesada(key);
    if (prev) {
      return {
        status: "SUCCESS", exito: true, duplicado: true,
        autoAjustados: [], incidentes: [],
        mensaje: "Conciliación ya procesada (" + prev.accion + ")",
        previo: prev
      };
    }
  }

  var autoAjustables = [];
  var incidentes = [];
  var TOLERANCIA_DETECCION = 0.01;
  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var tasaUSD = limpiarNumero(payload.tasaUSD || obtenerTasa(fechaHoy, "BCV"));
  var tasaUSDT = limpiarNumero(payload.tasaUSDT || obtenerTasa(fechaHoy, "USDT"));

  if (payload.saldos && typeof payload.saldos === "object") {
    var sheetSaldos = ss.getSheetByName("SALDOS");
    if (!sheetSaldos) return { status: "ERROR", mensaje: "No existe SALDOS" };

    var dataS = sheetSaldos.getDataRange().getValues();
    var monedas = payload.monedas || {};
    var diferenciasRaw = [];

    for (var nombreCuenta in payload.saldos) {
      var montoNuevo = limpiarNumero(payload.saldos[nombreCuenta]);
      var montoActual = null;
      for (var j = 1; j < dataS.length; j++) {
        var ctaFila = dataS[j][0] ? dataS[j][0].toString().trim() : "";
        if (ctaFila.toUpperCase() === nombreCuenta.toString().trim().toUpperCase()) {
          montoActual = limpiarNumero(dataS[j][1]);
          break;
        }
      }

      if (montoActual === null) {
        return {
          status: "ERROR",
          mensaje: "Cuenta inexistente en SALDOS: '" + nombreCuenta +
            "'. El modal de conciliación no crea cuentas nuevas."
        };
      }

      var dif = montoNuevo - montoActual;
      if (Math.abs(dif) > TOLERANCIA_DETECCION) {
        diferenciasRaw.push({
          cuenta: nombreCuenta, enSistema: montoActual,
          enReal: montoNuevo, diferencia: dif
        });
      }
    }

    var clasif = _clasificarDiferencias(diferenciasRaw, monedas, tasaUSD, tasaUSDT);
    autoAjustables = clasif.autoAjustables;
    incidentes = clasif.incidentes;
  }

  if (incidentes.length > 0) {
    for (var k = 0; k < incidentes.length; k++) {
      _registrarIncidenteAUDIT(incidentes[k], key);
    }
    return {
      status: "DESCUADRE",
      mensaje: "Hay " + incidentes.length + " cuenta(s) fuera de umbral. " +
               "No se auto-ajustó ninguna. Resuelve los incidentes primero.",
      diferencias: incidentes,
      autoAjustados: [],
      incidentesCount: incidentes.length,
      autoAjustablesCount: autoAjustables.length
    };
  }

  var autoAjustesAplicados = [];

  if (autoAjustables.length > 0) {
    var sheetHistorial = ss.getSheetByName("HISTORIAL");
    if (!sheetHistorial) return { status: "ERROR", mensaje: "No existe HISTORIAL" };
    var fechaTx = new Date();

    for (var a = 0; a < autoAjustables.length; a++) {
      var aut = autoAjustables[a];
      var idTxAjuste = "TX-AJ-" + Math.floor(Math.random() * 900000000 + 100000000);
      var tipoOp = aut.diferencia < 0 ? "EGRESO" : "INGRESO";
      var origenAjuste = aut.diferencia < 0 ? aut.cuenta : "AJUSTE_CONCILIACION";
      var destinoAjuste = aut.diferencia < 0 ? "AJUSTE_CONCILIACION" : aut.cuenta;
      var montoAbs = _r2(Math.abs(aut.diferencia));
      var tasaAp = aut.moneda === "USD" ? tasaUSD : (aut.moneda === "USDT" ? tasaUSDT : 1);
      var fuenteAp = aut.moneda === "USDT" ? "USDT" : "BCV";
      var montoBsEq = _r2(montoAbs * tasaAp);
      var sufijoKey = key !== "" ? " | IDEMP:" + key + "_" + aut.cuenta : "";

      sheetHistorial.appendRow([
        idTxAjuste, fechaTx, tipoOp, origenAjuste, destinoAjuste,
        montoAbs, aut.moneda, montoBsEq, 0,
        "Auto-ajuste conciliación: diff " + aut.diferencia.toFixed(2) + " " +
          aut.moneda + " (umbral " + aut.umbralEfectivoBs.toFixed(2) + " Bs)" + sufijoKey,
        tasaUSD, tasaUSDT, "AJUSTE_CONCILIACION", "N", "ACUMULADO", "",
        tasaAp, fuenteAp, montoBsEq
      ]);

      _registrarAutoAjusteAUDIT(aut, key, idTxAjuste);
      autoAjustesAplicados.push({
        cuenta: aut.cuenta, diferencia: aut.diferencia,
        moneda: aut.moneda, idTx: idTxAjuste, tipoOperacion: tipoOp
      });
    }
  }

  if (payload.saldos && typeof payload.saldos === "object") {
    var sheetSaldos2 = ss.getSheetByName("SALDOS");
    var dataS2 = sheetSaldos2.getDataRange().getValues();
    for (var nombreCuenta2 in payload.saldos) {
      var montoNuevo2 = limpiarNumero(payload.saldos[nombreCuenta2]);
      for (var j2 = 1; j2 < dataS2.length; j2++) {
        var ctaFila2 = dataS2[j2][0] ? dataS2[j2][0].toString().trim() : "";
        if (ctaFila2.toUpperCase() === nombreCuenta2.toString().trim().toUpperCase()) {
          sheetSaldos2.getRange(j2 + 1, 2).setValue(montoNuevo2);
          resultado.actualizados.saldos++;
          break;
        }
      }
    }
  }

  if (payload.tasaUSD || payload.tasaUSDT || payload.tasaEUR || payload.tasaUSDTParalelo || payload.BCV || payload.USDT) {
    var resTasas = actualizarTasas(payload);
    if (resTasas.status === "SUCCESS") {
      resultado.actualizados.tasas = resTasas.actualizados || 1;
    }
  }

  return {
    status: "SUCCESS", exito: true,
    actualizados: resultado.actualizados,
    autoAjustados: autoAjustesAplicados,
    incidentes: [],
    totalAjustes: autoAjustesAplicados.length,
    mensaje: autoAjustesAplicados.length > 0
      ? "Se aplicaron " + autoAjustesAplicados.length + " auto-ajuste(s)."
      : "Saldos y tasas actualizados."
  };
}

// ============================================================================
// 8. OPERACIONES (EGRESOS, INGRESOS, DIVISAS, TRASPASOS, CARGOS, FALTANTES)
// ============================================================================

function buscarGastos(params) {
  var res = obtenerConsultasConFecha(params);
  if (res.status === "SUCCESS") {
    return { status: "SUCCESS", gastos: res.gastos, totales: res.totales, resumenPorCategoria: res.resumenPorCategoria };
  }
  return res;
}

function registrarOperacion(payload) {
  var tasasReales = _resolverTasas(payload);
  var tasaUSD = tasasReales.tasaUSD;
  var tasaUSDT = tasasReales.tasaUSDT;
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial) return { status: "ERROR", mensaje: "Falta HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "Falta SALDOS" };

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    for (var hi = 1; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoTotal = limpiarNumero(payload.montoBsPagado || payload.montoBsCalculado || 0);
  var comisionBs = limpiarNumero(payload.comisionBs || 0);
  var cuentaSalida = payload.cuentaSalida || "Caja Efectivo Bs";
  var concepto = payload.concepto || payload.categoria || "Gasto";
  var categoria = payload.categoria || "OPERATIVO";
  var tipoOperacion = payload.tipoOperacion || "EGRESO";
  var origenFondos = (payload.origenFondos || "ACUMULADO").toString().toUpperCase();
  var parteDelCierre = payload.parteDelCierre === true ? "S" : "N";
  var noAfectaSaldo = payload.noAfectaSaldo === true;

  var esVarias = (cuentaSalida || "").toString().toUpperCase() === "VARIAS";
  var tieneDesglose = (payload.cuentasDesglose && payload.cuentasDesglose.length > 0);
  if (esVarias && !tieneDesglose) {
    return { status: "ERROR", mensaje: "La cuenta 'VARIAS' requiere un desglose (cuentasDesglose). Operación abortada para evitar cuenta fantasma." };
  }

  if (montoTotal <= 0) return { status: "ERROR", mensaje: "Monto inválido." };

  var esPrestamoTrabajador = (categoria === "PRESTAMO_TRABAJADOR");
  var filaTrabajadorIndex = -1;
  var montoUSD = 0;
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  var dataT = [];

  if (esPrestamoTrabajador) {
    if (!payload.cedula || payload.cedula.toString().trim() === "") {
      return { status: "ERROR", mensaje: "Falta la cédula del trabajador. No se registró nada." };
    }
    var cedulaClean = payload.cedula.toString().replace(/[^0-9]/g, "");
    if (cedulaClean === "") {
      return { status: "ERROR", mensaje: "Cédula inválida. Debe contener números. No se registró nada." };
    }
    if (!sheetTrab) return { status: "ERROR", mensaje: "No existe hoja NOMINA_PERSONAL." };

    dataT = sheetTrab.getDataRange().getValues();
    for (var ti = 1; ti < dataT.length; ti++) {
      var cedFila = (dataT[ti][2] || dataT[ti][0] || "").toString().replace(/[^0-9]/g, "");
      if (cedFila === cedulaClean) {
        filaTrabajadorIndex = ti;
        break;
      }
    }
    if (filaTrabajadorIndex === -1) {
      return { status: "ERROR", mensaje: "Trabajador no encontrado con cédula " + cedulaClean + ". No se registró nada." };
    }
    montoUSD = tasaUSD > 0 ? montoTotal / tasaUSD : 0;
  }

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var fechaOpStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  if (tasaUSD <= 0) tasaUSD = obtenerTasa(fechaOpStr, "BCV");
  if (tasaUSDT <= 0) tasaUSDT = obtenerTasa(fechaOpStr, "USDT");

  var destinoReal = payload.proveedor || payload.tercero || categoria;
  if (destinoReal === "VARIAS") destinoReal = "";
  if (noAfectaSaldo) {
    concepto = concepto + " | [INFORMATIVO - no afecta saldo]";
  }
  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  if (tieneDesglose) {
    for (var k = 0; k < payload.cuentasDesglose.length; k++) {
      var it = payload.cuentasDesglose[k];
      var ctaD = (it.cuenta || "Caja Efectivo Bs").toString().trim();
      if (ctaD.toUpperCase() === "VARIAS") {
        return { status: "ERROR", mensaje: "El desglose contiene la cuenta 'VARIAS'. Debe especificar una cuenta real." };
      }

      var monedaCuentaD = monedaDeCuenta(ctaD);
      var monedaItemD = (it.moneda || monedaCuentaD || "BS").toString().toUpperCase();
      var montoRawD = _r2(limpiarNumero(it.monto || 0));
      if (montoRawD <= 0) continue;

      var tasaAplicada = monedaCuentaD === "USDT" ? tasaUSDT : (monedaCuentaD === "USD" ? tasaUSD : 1);
      var montoNat = montoRawD;
      if ((monedaCuentaD === "USD" || monedaCuentaD === "USDT") && monedaItemD === "BS" && tasaAplicada > 0) {
        montoNat = _r2(montoRawD / tasaAplicada);
      }

      var comNativa = 0;
      if (k === 0 && comisionBs > 0) {
        comNativa = tasaAplicada > 0 ? _r2(comisionBs / tasaAplicada) : _r2(comisionBs);
      }

      var requeridoNativo = _r2(montoNat + comNativa);

      // ═══ FIX V244: NO vaciar en silencio si saldo insuficiente ═══
      if (!noAfectaSaldo) {
        var saldoD = obtenerSaldoCuenta(sheetSaldos, ctaD);
        if (saldoD < requeridoNativo) {
          return {
            status: "ERROR",
            mensaje: "Saldo insuficiente en '" + ctaD + "' (disponible: " + saldoD.toFixed(2) +
                     ", requerido: " + requeridoNativo.toFixed(2) + "). Operación abortada."
          };
        }
        actualizarSaldoEnHojaSaldos(sheetSaldos, ctaD, requeridoNativo, false);
      }

      var idTxPart = k === 0 ? idTx : "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var comBsPart = k === 0 ? _r2(comisionBs) : 0;
      var montoBsEqPart = (monedaCuentaD === "BS") ? montoNat : _r2(montoNat * tasaAplicada);
      var fuentePart = monedaCuentaD === "USDT" ? "USDT" : "BCV";

      sheetHistorial.appendRow([
        idTxPart, fechaTx, tipoOperacion, ctaD, destinoReal,
        montoNat, monedaCuentaD, montoBsEqPart, comBsPart,
        concepto,
        tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
        tasaAplicada, fuentePart, montoBsEqPart
      ]);
    }
  } else {
    var monedaCuenta = monedaDeCuenta(cuentaSalida);
    var tasaAplicada2 = monedaCuenta === "USDT" ? tasaUSDT : (monedaCuenta === "USD" ? tasaUSD : tasaUSD);
    var fuenteFinalOp = monedaCuenta === "USDT" ? "USDT" : "BCV";

    var montoDivisaPayload = limpiarNumero(payload.montoDivisa || payload.montoOriginal || 0);
    var montoNativo = _r2(montoTotal);
    if (monedaCuenta === "USDT" || monedaCuenta === "USD") {
      if (montoDivisaPayload > 0) {
        montoNativo = _r2(montoDivisaPayload);
      } else if ((payload.moneda || "").toString().toUpperCase() === monedaCuenta && limpiarNumero(payload.monto || 0) > 0) {
        montoNativo = _r2(limpiarNumero(payload.monto));
      } else if (tasaAplicada2 > 0) {
        montoNativo = _r2(montoTotal / tasaAplicada2);
      }
    }

    var comNativa2 = (comisionBs > 0 && tasaAplicada2 > 0) ? _r2(comisionBs / tasaAplicada2) : _r2(comisionBs);
    var requeridoNativo2 = _r2(montoNativo + comNativa2);

    // ═══ FIX V244: NO vaciar en silencio si saldo insuficiente ═══
    if (!noAfectaSaldo) {
      var saldoDisponible = obtenerSaldoCuenta(sheetSaldos, cuentaSalida);
      if (saldoDisponible < requeridoNativo2) {
        return {
          status: "ERROR",
          mensaje: "Saldo insuficiente en '" + cuentaSalida + "' (disponible: " + saldoDisponible.toFixed(2) +
                   ", requerido: " + requeridoNativo2.toFixed(2) + "). Operación abortada."
        };
      }
      actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaSalida, requeridoNativo2, false);
    }

    var montoBsNeto = _r2(montoTotal - comisionBs);
    sheetHistorial.appendRow([
      idTx, fechaTx, tipoOperacion, cuentaSalida, destinoReal,
      montoNativo, monedaCuenta, montoBsNeto, _r2(comisionBs),
      concepto,
      tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
      tasaAplicada2, fuenteFinalOp, _r2(montoTotal)
    ]);
  }

  if (payload.idPendiente && payload.idPendiente.toString().trim() !== "") {
    try {
      marcarPendientePagado({
        id: payload.idPendiente.toString().trim(),
        idTxPago: idTx
      });
    } catch (ePend) {
      Logger.log("Error marcando pendiente pagado: " + ePend);
    }
  }

  if (esPrestamoTrabajador && filaTrabajadorIndex !== -1) {
    var deudaActual = limpiarNumero(dataT[filaTrabajadorIndex][9] || 0);
    var nuevaDeuda = _r2(deudaActual + montoUSD);
    sheetTrab.getRange(filaTrabajadorIndex + 1, 10).setValue(nuevaDeuda);

    return {
      status: "SUCCESS", exito: true, idTx: idTx,
      mensaje: "Préstamo registrado. Deuda nueva: $" + nuevaDeuda.toFixed(2),
      deudaNueva: nuevaDeuda,
      montoUSD: montoUSD
    };
  }

  return { status: "SUCCESS", exito: true, idTx: idTx, mensaje: "Egreso registrado correctamente" };
}

function registrarCompraDivisa(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var cuentaOrigenNombre = (payload.cuentaOrigen || payload.origen || "Caja Efectivo Bs").toString().trim();
  var cuentaDestinoNombre = (payload.cuentaDestino || payload.destino || "Binance Pay").toString().trim();

  var origen = buscarCuenta(cuentaOrigenNombre);
  var destino = buscarCuenta(cuentaDestinoNombre);

  var tasa = _r2(limpiarNumero(payload.tasaUsada !== undefined ? payload.tasaUsada : (payload.tasa || 0)));
  var montoDivisa = _r2(limpiarNumero(payload.montoDivisa || payload.monto || 0));
  var montoBs = _r2(limpiarNumero(payload.montoBs || 0));

  if (montoBs <= 0 && montoDivisa > 0 && tasa > 0) {
    montoBs = _r2(montoDivisa * tasa);
  }

  if (tasa <= 0) {
    return { status: "ERROR", mensaje: "Tasa debe ser mayor a 0." };
  }
  if (montoDivisa <= 0 || montoBs <= 0) {
    return { status: "ERROR", mensaje: "Montos inválidos." };
  }
  if (origen.moneda === destino.moneda) {
    return { status: "ERROR", mensaje: "Las cuentas origen y destino deben tener monedas distintas (compra de divisa rechazada)." };
  }
  if (Math.abs(_r2(montoDivisa * tasa) - _r2(montoBs)) > 0.01) {
    return { status: "ERROR", mensaje: "Conservación de monto ±0.01 violada: " + montoDivisa + " * " + tasa + " != " + montoBs };
  }

  var idempotenciaKey = (payload.idempotenciaKey || "").toString().trim();
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var fechaTx = new Date();
  var fechaOp = payload.fechaOperativa || payload.fechaOperacion || "";
  if (fechaOp.toString().trim() !== "") {
    try {
      var fp = new Date(fechaOp.toString().trim() + "T12:00:00");
      if (!isNaN(fp.getTime())) fechaTx = fp;
    } catch (e) {}
  }

  var concepto = "Compra " + montoDivisa.toFixed(2) + " " + destino.moneda + " a tasa " + tasa.toFixed(2) + " desde " + origen.nombre;
  if (payload.concepto && payload.concepto.toString().trim() !== "" && payload.concepto !== "Compra de divisa" && payload.concepto.indexOf("Compra") !== 0) {
    concepto = payload.concepto.toString().trim() + " | " + concepto;
  }
  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  var fechaCdStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  var tasaRefCd = obtenerTasa(fechaCdStr, "USDT");
  var tasaFinalCd = tasa > 0 ? tasa : tasaRefCd;
  var fuenteFinalCd = tasa > 0 ? "MANUAL" : "USDT";

  sheetHistorial.appendRow([
    idTx, fechaTx, "COMPRA_DIVISA", origen.cuentaId, destino.cuentaId,
    montoBs, origen.moneda, montoBs, 0, concepto,
    tasaFinalCd, tasaRefCd, "COMPRA_DIVISA", "N", "ACUMULADO", "",
    tasaFinalCd, fuenteFinalCd, montoBs
  ]);

  actualizarSaldoEnHojaSaldos(origen.cuentaId, -montoBs);
  actualizarSaldoEnHojaSaldos(destino.cuentaId, +montoDivisa);

  return {
    status: "SUCCESS",
    exito: true,
    idTx: idTx,
    mensaje: "Compra de divisa registrada correctamente"
  };
}

function registrarTraspaso(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS",
          exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var cuentaOrigen = (payload.cuentaOrigen || "").toString().trim();
  var cuentaDestino = (payload.cuentaDestino || "").toString().trim();
  var montoOrigen = _r2(limpiarNumero(payload.monto || 0));
  var montoDestino = _r2(limpiarNumero(payload.montoDestino || 0));
  var montoBs = _r2(limpiarNumero(payload.montoBs || 0));
  var monedaOrigen = (payload.monedaOrigen || monedaDeCuenta(cuentaOrigen) || "BS").toString().toUpperCase();
  var monedaDestino = (payload.monedaDestino || monedaDeCuenta(cuentaDestino) || "BS").toString().toUpperCase();
  var tipoTraspaso = payload.tipoTraspaso || "OTRO_BANCO";
  var concepto = payload.concepto || "Traspaso entre cuentas";
  var origenFondos = (payload.origenFondos || "ACUMULADO").toString().toUpperCase();
  var tasasReales = _resolverTasas(payload);
  var tasaUSD = tasasReales.tasaUSD;
  var tasaUSDT = tasasReales.tasaUSDT;

  if (montoOrigen <= 0) return { status: "ERROR", mensaje: "Monto inválido." };
  if (cuentaOrigen === "" || cuentaDestino === "") {
    return { status: "ERROR", mensaje: "Cuenta origen y destino son obligatorias." };
  }
  if (cuentaOrigen === cuentaDestino) {
    return { status: "ERROR", mensaje: "La cuenta origen y destino no pueden ser iguales." };
  }

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var fechaTrStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  if (tasaUSD <= 0) tasaUSD = obtenerTasa(fechaTrStr, "BCV");
  if (tasaUSDT <= 0) tasaUSDT = obtenerTasa(fechaTrStr, "USDT");

  var comisionNativa = 0;
  if (tipoTraspaso === "OTRO_BANCO") {
    comisionNativa = _r2(montoOrigen * 0.003);
  }

  var totalDebito = _r2(montoOrigen + comisionNativa);

  var saldoOrigen = obtenerSaldoCuenta(sheetSaldos, cuentaOrigen);
  if (saldoOrigen < totalDebito) {
    return {
      status: "ERROR",
      mensaje: "Fondos insuficientes en " + cuentaOrigen +
               ". Disponible: " + saldoOrigen.toFixed(2) + " " + monedaOrigen +
               " | Requerido: " + totalDebito.toFixed(2) + " " + monedaOrigen
    };
  }

  actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaOrigen, totalDebito, false);
  actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaDestino, montoDestino, true);

  var tipoDetalle = "TRASPASO_INTERBANCARIO";
  if (tipoTraspaso === "MISMO_BANCO") tipoDetalle = "TRASPASO_MISMO_BANCO";
  else if (tipoTraspaso === "PAGO_MOVIL") tipoDetalle = "TRASPASO_PAGO_MOVIL";

  var detalleCom = comisionNativa > 0
    ? " | Com: " + comisionNativa.toFixed(2) + " " + monedaOrigen
    : "";

  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  var tasaFinalTr = monedaOrigen === "USDT" ? tasaUSDT : (monedaOrigen === "USD" ? tasaUSD : tasaUSD);
  var fuenteFinalTr = monedaOrigen === "USDT" ? "USDT" : "BCV";
  var montoBsTr = montoBs > 0 ? montoBs : (monedaOrigen === "BS" ? montoOrigen : _r2(montoOrigen * tasaFinalTr));
  var comisionBsCol = (monedaOrigen === "BS") ? comisionNativa : _r2(comisionNativa * tasaFinalTr);

  sheetHistorial.appendRow([
    idTx, fechaTx, tipoDetalle, cuentaOrigen, cuentaDestino,
    montoOrigen, monedaOrigen, montoBsTr, comisionBsCol,
    concepto + detalleCom +
      " | Enviado: " + montoOrigen.toFixed(2) + " " + monedaOrigen +
      " | Recibido: " + montoDestino.toFixed(2) + " " + monedaDestino,
    tasaUSD, tasaUSDT, "TRASPASO", "N", origenFondos, "",
    tasaFinalTr, fuenteFinalTr, montoBsTr
  ]);

  return {
    status: "SUCCESS", exito: true, idTx: idTx,
    mensaje: "Traspaso registrado correctamente",
    comision: comisionNativa,
    totalDebitado: totalDebito
  };
}

function registrarCargoFijoMensual(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };
  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var monto = limpiarNumero(payload.montoBs || payload.monto || 0);
  var cuentaSalida = payload.cuentaSalida || "Caja Efectivo Bs";
  var concepto = payload.concepto || "Cargo Fijo Mensual";
  var categoria = payload.categoria || "CARGO_FIJO";

  if (monto > 0) {
    var saldoDisponible = obtenerSaldoCuenta(sheetSaldos, cuentaSalida);
    if (saldoDisponible < monto) {
      return { status: "ERROR", mensaje: "Fondos insuficientes en " + cuentaSalida };
    }
    var fechaCfStr = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    var tasaRefCf = obtenerTasa(fechaCfStr, "BCV");

    actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaSalida, monto, false);
    sheetHistorial.appendRow([
      idTx, new Date(), "CARGO_FIJO", cuentaSalida, "GASTOS",
      monto, "BS", monto, 0, concepto,
      tasaRefCf, 0, categoria, "N", "ACUMULADO", "",
      tasaRefCf, "BCV", monto
    ]);
  }
  return { status: "SUCCESS", exito: true, idTx: idTx };
}

function verificarEstadoDelDia() {
  var tz = "America/Caracas";
  var hoy = new Date();
  var diaSemana = Number(Utilities.formatDate(hoy, tz, "u"));
  var fechaHoy = Utilities.formatDate(hoy, tz, "yyyy-MM-dd");
  var ss = obtenerSpreadsheet();

  var tasasCargadas = false, fechaVigente = "";
  var sheetTasas = ss.getSheetByName("TASAS_HISTORICO");
  if (sheetTasas && sheetTasas.getLastRow() >= 2) {
    var data = sheetTasas.getRange(2, 1, sheetTasas.getLastRow() - 1, 1).getValues();
    var fechasCargadas = {};
    for (var i = 0; i < data.length; i++) {
      var f = convertirAFecha(data[i][0]);
      if (f !== "") fechasCargadas[f] = true;
    }
    for (var d = 0; d < 5; d++) {
      var fechaCheck = new Date(hoy.getTime() - d * 24 * 60 * 60 * 1000);
      var fechaStr = Utilities.formatDate(fechaCheck, tz, "yyyy-MM-dd");
      if ([6, 7].indexOf(Number(Utilities.formatDate(fechaCheck, tz, "u"))) !== -1) continue;
      if (fechasCargadas[fechaStr]) { tasasCargadas = true; fechaVigente = fechaStr; break; }
    }
  }

  var ultimoCierre = "";
  var sheetCierres = ss.getSheetByName("HISTORIAL_CIERRES");
  if (sheetCierres && sheetCierres.getLastRow() >= 2) {
    var dataC = sheetCierres.getRange(2, 1, sheetCierres.getLastRow() - 1, 2).getValues();
    for (var c = 0; c < dataC.length; c++) {
      var fCierre = _normalizarFecha(dataC[c][1], tz);
      if (fCierre > ultimoCierre) ultimoCierre = fCierre;
    }
  }

  var ayer = new Date(hoy);
  if (diaSemana === 1) ayer.setDate(hoy.getDate() - 3);
  else if (diaSemana === 7) ayer.setDate(hoy.getDate() - 2);
  else ayer.setDate(hoy.getDate() - 1);

  var fechaEsperada = Utilities.formatDate(ayer, tz, "yyyy-MM-dd");
  var faltaCierre = (ultimoCierre < fechaEsperada) && (diaSemana !== 6 && diaSemana !== 7);

  return {
    status: "SUCCESS",
    tasasCargadas: tasasCargadas,
    esFinDeSemana: (diaSemana === 6 || diaSemana === 7),
    fecha: fechaHoy,
    fechaVigente: fechaVigente,
    ultimoCierre: ultimoCierre,
    faltaCierre: faltaCierre
  };
}

function convertirAFecha(valor) {
  if (!valor) return "";
  try {
    if (valor instanceof Date) {
      return Utilities.formatDate(valor, "America/Caracas", "yyyy-MM-dd");
    }
    return valor.toString().substring(0, 10);
  } catch (e) {
    return "";
  }
}

function registrarFaltante(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial) return { status: "ERROR", mensaje: "Falta HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "Falta SALDOS" };

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Faltante ya registrado (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoBs = limpiarNumero(payload.montoBs || 0);
  var cuentaOrigen = payload.cuentaOrigen || "Caja Efectivo Bs";
  var nota = payload.nota || "";

  if (montoBs <= 0) return { status: "ERROR", mensaje: "Monto inválido." };

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var saldoDisponible = obtenerSaldoCuenta(sheetSaldos, cuentaOrigen);
  if (saldoDisponible < montoBs) {
    return {
      status: "ERROR",
      mensaje: "Fondos insuficientes en " + cuentaOrigen +
               ". Disponible: " + saldoDisponible.toFixed(2) +
               " | Requerido: " + montoBs.toFixed(2)
    };
  }

  actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaOrigen, montoBs, false);

  var concepto = "FALTANTE CIERRE" + (nota !== "" ? " - " + nota : "");
  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  var fechaFaStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  var tasaRefFa = obtenerTasa(fechaFaStr, "BCV");
  var tasaFinalFa = (limpiarNumero(payload.tasaUSD || 0) > 0) ? limpiarNumero(payload.tasaUSD) : tasaRefFa;
  var fuenteFinalFa = (limpiarNumero(payload.tasaUSD || 0) > 0) ? "MANUAL" : "BCV";

  sheetHistorial.appendRow([
    idTx, fechaTx, "EGRESO", cuentaOrigen, "VARIAS",
    montoBs, "BS", montoBs, 0,
    concepto, limpiarNumero(payload.tasaUSD || 0), limpiarNumero(payload.tasaUSDT || 0), "FALTANTE", "N", "ACUMULADO", "",
    tasaFinalFa, fuenteFinalFa, montoBs
  ]);

  return { status: "SUCCESS", exito: true, idTx: idTx, mensaje: "Faltante registrado" };
}

function registrarIngreso(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial) return { status: "ERROR", mensaje: "Falta HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "Falta SALDOS" };

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoBs = _r2(limpiarNumero(payload.montoBs || 0));
  var cuentaDestino = payload.cuentaDestino || "Caja Efectivo Bs";
  var concepto = payload.concepto || "Ingreso";
  var categoria = payload.categoria || "VENTA";
  var parteDelCierre = (categoria === "VENTA" || categoria === "COBRO_CLIENTE") ? "S" : "N";
  var origenFondos = (payload.origenFondos || "VENTA_DIA").toString().toUpperCase();
  var tasasReales = _resolverTasas(payload);
  var tasaUSD = tasasReales.tasaUSD;
  var tasaUSDT = tasasReales.tasaUSDT;

  if (montoBs <= 0) return { status: "ERROR", mensaje: "Monto inválido." };

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var fechaOpStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  if (tasaUSD <= 0) tasaUSD = obtenerTasa(fechaOpStr, "BCV");
  if (tasaUSDT <= 0) tasaUSDT = obtenerTasa(fechaOpStr, "USDT");

  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  if (payload.cuentasDesglose && payload.cuentasDesglose.length > 0) {
    for (var k = 0; k < payload.cuentasDesglose.length; k++) {
      var it = payload.cuentasDesglose[k];
      var ctaD = (it.cuenta || "Caja Efectivo Bs").toString().trim();
      var monedaCuentaD = monedaDeCuenta(ctaD);
      var monedaItemD = (it.moneda || monedaCuentaD || "BS").toString().toUpperCase();
      var montoRawD = _r2(limpiarNumero(it.monto || 0));
      if (montoRawD <= 0) continue;

      var tasaAp = monedaCuentaD === "USDT" ? tasaUSDT : (monedaCuentaD === "USD" ? tasaUSD : 1);
      var fuenteAp = monedaCuentaD === "USDT" ? "USDT" : "BCV";
      var montoNat = montoRawD;
      if ((monedaCuentaD === "USD" || monedaCuentaD === "USDT") && monedaItemD === "BS" && tasaAp > 0) {
        montoNat = _r2(montoRawD / tasaAp);
      }

      actualizarSaldoEnHojaSaldos(sheetSaldos, ctaD, montoNat, true);

      var idTxPart = k === 0 ? idTx : "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var montoBsEq = (monedaCuentaD === "BS") ? montoNat : _r2(montoNat * tasaAp);

      sheetHistorial.appendRow([
        idTxPart, fechaTx, "INGRESO", "VARIAS", ctaD,
        montoNat, monedaCuentaD, montoBsEq, 0, concepto,
        tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
        tasaAp, fuenteAp, montoBsEq
      ]);
    }
  } else {
    var monedaDest = monedaDeCuenta(cuentaDestino);
    var tasaAp2 = monedaDest === "USDT" ? tasaUSDT : (monedaDest === "USD" ? tasaUSD : 1);
    var fuenteAp2 = monedaDest === "USDT" ? "USDT" : "BCV";
    var montoDivisaPayload = limpiarNumero(payload.montoDivisa || payload.montoOriginal || 0);
    var montoNativo = montoBs;

    if (monedaDest === "USDT" || monedaDest === "USD") {
      if (montoDivisaPayload > 0) montoNativo = _r2(montoDivisaPayload);
      else if (tasaAp2 > 0) montoNativo = _r2(montoBs / tasaAp2);
    }

    actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaDestino, montoNativo, true);

    sheetHistorial.appendRow([
      idTx, fechaTx, "INGRESO", "VARIAS", cuentaDestino,
      montoNativo, monedaDest, montoBs, 0, concepto,
      tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
      tasaAp2, fuenteAp2, montoBs
    ]);
  }

  return {
    status: "SUCCESS", exito: true, idTx: idTx,
    mensaje: "Ingreso registrado correctamente"
  };
}

// ============================================================================
// 9. CUENTAS PENDIENTES (POR PAGAR)
// ============================================================================

function registrarPendiente(payload) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) {
    sheet = ss.insertSheet("CUENTAS_PENDIENTES");
    sheet.appendRow([
      "ID", "Fecha", "Vencimiento", "Tipo", "Tercero",
      "Concepto", "Monto", "Moneda", "Estado", "Fecha Pago", "ID Tx Pago", "Nota"
    ]);
  }

  var tipo = (payload.tipo || "POR_PAGAR").toString().toUpperCase();
  var tercero = (payload.tercero || "").toString().trim();
  var concepto = (payload.concepto || "").toString().trim();
  var monto = limpiarNumero(payload.monto || 0);
  var moneda = (payload.moneda || "BS").toString().toUpperCase();
  var fechaVencimiento = (payload.fechaVencimiento || "").toString().trim();
  var nota = (payload.nota || "").toString().trim();

  if (monto <= 0) return { status: "ERROR", mensaje: "Monto inválido." };
  if (tercero === "") return { status: "ERROR", mensaje: "Tercero obligatorio." };

  var fechaRegistro = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var id = "CP-" + Math.floor(Math.random() * 900000 + 100000);

  sheet.appendRow([
    id, fechaRegistro, fechaVencimiento, tipo, tercero,
    concepto, monto, moneda, "PENDIENTE", "", "", nota
  ]);

  return {
    status: "SUCCESS",
    exito: true,
    id: id,
    mensaje: "Pendiente registrado correctamente"
  };
}

function marcarPendientePagado(payload) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) return { status: "ERROR", mensaje: "No existe CUENTAS_PENDIENTES" };

  var id = (payload.id || "").toString().trim();
  if (id === "") return { status: "ERROR", mensaje: "Falta el ID." };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "ERROR", mensaje: "No hay pendientes." };

  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");

  for (var i = 0; i < data.length; i++) {
    if (data[i][0].toString().trim() === id) {
      sheet.getRange(i + 2, 9).setValue("PAGADO");
      sheet.getRange(i + 2, 10).setValue(fechaHoy);
      sheet.getRange(i + 2, 11).setValue(payload.idTxPago || "");
      return {
        status: "SUCCESS",
        exito: true,
        mensaje: "Pendiente marcado como pagado"
      };
    }
  }

  return { status: "ERROR", mensaje: "No se encontró el ID: " + id };
}

function obtenerPendientes(params) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) return { status: "ERROR", pendientes: [], totalPorPagar: 0 };

  var soloActivos = true;
  if (params && params.todos === "true") soloActivos = false;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", pendientes: [], totalPorPagar: 0 };

  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var pendientes = [];
  var totalPorPagar = 0;

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var estado = row[8] ? row[8].toString().toUpperCase() : "PENDIENTE";
    if (soloActivos && estado !== "PENDIENTE") continue;

    var monto = limpiarNumero(row[6]);
    var moneda = row[7] ? row[7].toString() : "BS";

    var item = {
      id: row[0] ? row[0].toString() : "",
      fechaRegistro: row[1] ? row[1].toString().substring(0, 10) : "",
      fechaVencimiento: row[2] ? row[2].toString().substring(0, 10) : "",
      tipo: row[3] ? row[3].toString() : "POR_PAGAR",
      tercero: row[4] ? row[4].toString() : "",
      concepto: row[5] ? row[5].toString() : "",
      monto: monto,
      moneda: moneda,
      estado: estado,
      fechaPago: row[9] ? row[9].toString().substring(0, 10) : "",
      idTxPago: row[10] ? row[10].toString() : "",
      nota: row[11] ? row[11].toString() : ""
    };
    pendientes.push(item);

    if (estado === "PENDIENTE" && item.tipo === "POR_PAGAR") {
      if (moneda === "BS") totalPorPagar += monto;
    }
  }

  return {
    status: "SUCCESS",
    pendientes: pendientes,
    totalPorPagar: totalPorPagar
  };
}

function obtenerPendientesPorPagar() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) return { status: "ERROR", pendientes: [] };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", pendientes: [] };

  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var pendientes = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var estado = row[8] ? row[8].toString().toUpperCase() : "PENDIENTE";
    if (estado !== "PENDIENTE") continue;
    pendientes.push({
      id: row[0] ? row[0].toString() : "",
      tercero: row[4] ? row[4].toString() : "",
      concepto: row[5] ? row[5].toString() : "",
      monto: limpiarNumero(row[6]),
      moneda: row[7] ? row[7].toString() : "BS"
    });
  }
  return { status: "SUCCESS", pendientes: pendientes };
}

// ============================================================================
// 10. RESUMEN GERENCIAL Y REPORTES
// ============================================================================

function obtenerResumenGerencial(params) {
  var fecha = "";
  if (params) fecha = (params.fecha || "").toString().trim();
  if (fecha === "") fecha = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHist) return { status: "ERROR", mensaje: "Falta HISTORIAL" };

  var tz = "America/Caracas";
  var tasaBCV = obtenerTasa(fecha, "BCV");
  var tasaUSDT = obtenerTasa(fecha, "USDT");

  var saldosActuales = {};
  if (sheetSaldos) {
    var lastRowS = sheetSaldos.getLastRow();
    if (lastRowS >= 2) {
      var dataS = sheetSaldos.getRange(2, 1, lastRowS - 1, 2).getValues();
      for (var i = 0; i < dataS.length; i++) {
        var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
        if (cta !== "") saldosActuales[cta] = _r2(limpiarNumero(dataS[i][1]));
      }
    }
  }

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) {
    return {
      status: "SUCCESS",
      fecha: fecha,
      ventas: { pos: 0, pm: 0, efectivo: 0, divisas: 0 },
      saldos: [],
      resumen: { ingresos: 0, egresos: 0, comisiones: 0, ganancia: 0, margen: 0 },
      categorias: [],
      totales: { ingresos: 0, egresos: 0 }
    };
  }

  var data = sheetHist.getRange(2, 1, lastRow - 1, 19).getValues();

  var netoPosteriorPorCuenta = {};
  var porCuentaDia = {};

  var ventasPOS = 0, ventasPM = 0, ventasEfectivo = 0, ventasDivisas = 0;
  var ingresosDia = 0, egresosDia = 0, comisionesDia = 0;
  var porCategoria = {};

  function sumarEnCuentaMapa(mapa, cuentaNombre, delta) {
    if (!cuentaNombre || delta === 0) return;
    var keyBuscada = cuentaNombre.toUpperCase().replace(/[_ ]/g, "");
    var encontrada = cuentaNombre;
    for (var k in saldosActuales) {
      if (k.toUpperCase().replace(/[_ ]/g, "") === keyBuscada) {
        encontrada = k;
        break;
      }
    }
    mapa[encontrada] = _r2((mapa[encontrada] || 0) + delta);
  }

  for (var j = 0; j < data.length; j++) {
    var row = data[j];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

    var f = _normalizarFecha(row[1], tz);
    if (!f) continue;

    var tipo = row[2] ? row[2].toString().toUpperCase() : "OPERACION";
    if (tipo === "OBSERVACION") continue;

    var origen = row[3] ? row[3].toString().trim() : "";
    var destino = row[4] ? row[4].toString().trim() : "";
    var monto = _r2(limpiarNumero(row[5]));
    var moneda = row[6] ? row[6].toString().toUpperCase().trim() : "BS";
    var montoNeto = _r2(limpiarNumero(row[7]));
    var comision = _r2(limpiarNumero(row[8]));
    var concepto = row[9] ? row[9].toString() : "";
    var tasaRowUsd = _r2(limpiarNumero(row[10]));
    var tasaRowUsdt = _r2(limpiarNumero(row[11]));
    var categoria = row[12] ? row[12].toString() : "";
    var montoBsCol = (row[18] !== undefined && row[18] !== "") ? _r2(limpiarNumero(row[18])) : 0;

    var movObj = {
      tipo: tipo,
      origen: origen,
      destino: destino,
      monto: monto,
      moneda: moneda,
      montoNeto: montoNeto,
      comision: comision,
      concepto: concepto,
      tasa: tasaRowUsd > 0 ? tasaRowUsd : tasaBCV,
      tasaUSD: tasaRowUsd > 0 ? tasaRowUsd : tasaBCV,
      tasaUSDT: tasaRowUsdt > 0 ? tasaRowUsdt : tasaUSDT
    };

    if (f > fecha) {
      var deltasPost = _obtenerCuentasDeMovimiento(movObj);
      for (var dp = 0; dp < deltasPost.length; dp++) {
        sumarEnCuentaMapa(netoPosteriorPorCuenta, deltasPost[dp].cuenta, deltasPost[dp].delta);
      }
      continue;
    }

    if (f !== fecha) continue;

    var deltasDia = _obtenerCuentasDeMovimiento(movObj);
    for (var dd = 0; dd < deltasDia.length; dd++) {
      var ctaD = deltasDia[dd].cuenta;
      var dVal = deltasDia[dd].delta;
      var keyBuscadaD = ctaD.toUpperCase().replace(/[_ ]/g, "");
      var ctaRealD = ctaD;
      for (var ks in saldosActuales) {
        if (ks.toUpperCase().replace(/[_ ]/g, "") === keyBuscadaD) {
          ctaRealD = ks;
          break;
        }
      }
      if (!porCuentaDia[ctaRealD]) porCuentaDia[ctaRealD] = { ingresos: 0, egresos: 0 };
      if (dVal > 0) porCuentaDia[ctaRealD].ingresos = _r2(porCuentaDia[ctaRealD].ingresos + dVal);
      else if (dVal < 0) porCuentaDia[ctaRealD].egresos = _r2(porCuentaDia[ctaRealD].egresos + Math.abs(dVal));
    }

    var tasaRefUsd = tasaRowUsd > 0 ? tasaRowUsd : tasaBCV;
    var tasaRefUsdt = tasaRowUsdt > 0 ? tasaRowUsdt : tasaUSDT;
    var equivBs = montoBsCol > 0 ? montoBsCol : (
      moneda === "USD" ? _r2(monto * tasaRefUsd) :
      moneda === "USDT" ? _r2(monto * tasaRefUsdt) :
      (montoNeto > 0 ? montoNeto : monto)
    );

    var esIngreso = tipo.indexOf("INGRESO") !== -1 ||
                    tipo.indexOf("CIERRE_POS") !== -1 ||
                    tipo.indexOf("CIERRE_PAGO_MOVIL") !== -1;

    if (tipo === "CIERRE_POS") {
      ventasPOS += equivBs;
      ingresosDia += equivBs;
    } else if (tipo === "CIERRE_PAGO_MOVIL") {
      ventasPM += equivBs;
      ingresosDia += equivBs;
    } else if (esIngreso) {
      ingresosDia += equivBs;
      if (moneda === "USD" || moneda === "USDT") {
        ventasDivisas += equivBs;
      } else {
        ventasEfectivo += equivBs;
      }
    } else {
      if (tipo.indexOf("TRASPASO") === -1 &&
          tipo.indexOf("COMPRA_DIVISA") === -1 &&
          tipo.indexOf("PRESTAMO") === -1 &&
          categoria !== "PRESTAMO_TRABAJADOR" &&
          categoria !== "PRESTAMO") {
        egresosDia += equivBs;
        if (categoria !== "") {
          porCategoria[categoria] = _r2((porCategoria[categoria] || 0) + equivBs);
        }
      }
    }
    comisionesDia += comision;
  }

  var saldosArr = [];
  var cuentas = Object.keys(saldosActuales);
  for (var k = 0; k < cuentas.length; k++) {
    var c = cuentas[k];
    var saldoActual = saldosActuales[c] || 0;
    var netoPost = netoPosteriorPorCuenta[c] || 0;
    var saldoFinalDia = _r2(saldoActual - netoPost);
    var mov = porCuentaDia[c] || { ingresos: 0, egresos: 0 };
    var saldoInicio = _r2(saldoFinalDia - mov.ingresos + mov.egresos);

    saldosArr.push({
      cuenta: c,
      moneda: monedaDeCuenta(c),
      inicio: saldoInicio,
      ingresos: mov.ingresos,
      egresos: mov.egresos,
      final: saldoFinalDia
    });
  }

  var catArr = [];
  for (var cc in porCategoria) {
    catArr.push({ nombre: cc, monto: porCategoria[cc] });
  }
  catArr.sort(function(a, b) { return b.monto - a.monto; });

  var ganancia = _r2(ingresosDia - egresosDia);
  var margen = ingresosDia > 0 ? (ganancia / ingresosDia * 100) : 0;

  return {
    status: "SUCCESS",
    fecha: fecha,
    ventas: {
      pos: _r2(ventasPOS),
      pm: _r2(ventasPM),
      efectivo: _r2(ventasEfectivo),
      divisas: _r2(ventasDivisas)
    },
    saldos: saldosArr,
    resumen: {
      ingresos: _r2(ingresosDia),
      egresos: _r2(egresosDia),
      comisiones: _r2(comisionesDia),
      ganancia: ganancia,
      margen: _r2(margen)
    },
    categorias: catArr
  };
}

function onOpen() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var hojas = ["SALDOS", "HISTORIAL", "HISTORIAL_CIERRES", "NOMINA_PERSONAL", "CONFIG", "TASAS_HISTORICO", "DIFERENCIAS_CAMBIARIAS", "MAESTRO_CUENTAS"];
  hojas.forEach(function(nombre) {
    var sheet = ss.getSheetByName(nombre);
    if (!sheet) return;
    try {
      var lastCol = sheet.getLastColumn();
      if (lastCol > 0) {
        for (var i = 1; i <= lastCol; i++) {
          sheet.autoResizeColumn(i);
        }
        for (var j = 1; j <= lastCol; j++) {
          var ancho = sheet.getColumnWidth(j);
          if (ancho > 300) sheet.setColumnWidth(j, 300);
          if (ancho < 80) sheet.setColumnWidth(j, 80);
        }
      }
      if (nombre === "SALDOS") {
        sheet.getRange("B2:B").setNumberFormat("#,##0.00");
      } else if (nombre === "HISTORIAL") {
        sheet.getRange("A2:A").setNumberFormat("@");
        sheet.getRange("B2:B").setNumberFormat("dd/mm/yyyy hh:mm");
        sheet.getRange("F2:F").setNumberFormat("#,##0.00");
        sheet.getRange("H2:H").setNumberFormat("#,##0.00");
        sheet.getRange("I2:I").setNumberFormat("#,##0.00");
        sheet.getRange("K2:K").setNumberFormat("#,##0.00");
        sheet.getRange("L2:L").setNumberFormat("#,##0.00");
      } else if (nombre === "HISTORIAL_CIERRES") {
        sheet.getRange("B2:B").setNumberFormat("dd/mm/yyyy hh:mm");
        sheet.getRange("C2:H").setNumberFormat("#,##0.00");
        sheet.getRange("K2:L").setNumberFormat("#,##0.00");
      } else if (nombre === "NOMINA_PERSONAL") {
        sheet.getRange("E2:E").setNumberFormat("dd/mm/yyyy");
        sheet.getRange("F2:G").setNumberFormat("#,##0.00");
        sheet.getRange("J2:K").setNumberFormat("#,##0.00");
        sheet.getRange("L2:L").setNumberFormat("dd/mm/yyyy");
      } else if (nombre === "CONFIG") {
        sheet.getRange("B2:B").setNumberFormat("#,##0.00");
      } else if (nombre === "TASAS_HISTORICO") {
        sheet.getRange("A2:A").setNumberFormat("dd/mm/yyyy");
        sheet.getRange("B2:E").setNumberFormat("#,##0.00");
      } else if (nombre === "DIFERENCIAS_CAMBIARIAS") {
        sheet.getRange("B2:B").setNumberFormat("dd/mm/yyyy");
        sheet.getRange("C2:H").setNumberFormat("#,##0.00");
      }
    } catch (e) {}
  });
}

function obtenerDetalleCierre(payload) {
  var idCierre = "";
  var fechaCierre = "";
  var ventaTotalPayload = 0;
  var descuadrePayload = 0;
  var tasaBCVPayload = 0;
  if (payload) {
    idCierre = (payload.idCierre || "").toString().trim();
    fechaCierre = (payload.fechaCierre || "").toString().trim();
    ventaTotalPayload = limpiarNumero(payload.ventaTotal || 0);
    descuadrePayload = limpiarNumero(payload.descuadre || 0);
    tasaBCVPayload = limpiarNumero(payload.tasaBCV || 0);
  }
  if (idCierre === "") return { status: "ERROR", mensaje: "Falta idCierre" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) return { status: "ERROR", mensaje: "Falta HISTORIAL" };

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", distribucion: [], gastosVenta: [], gastosAcumulado: [] };

  var tz = "America/Caracas";
  var data = sheetHist.getRange(2, 1, lastRow - 1, 16).getValues();

  var distribucion = [];
  var gastosVenta = [];
  var gastosAcumulado = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0) continue;

    var idSesion = row[15] ? row[15].toString().trim() : "";
    var fechaFila = _normalizarFecha(row[1], tz);
    var coincidePorId = (idSesion === idCierre);
    var coincidePorFecha = (idSesion === "" && fechaFila === fechaCierre);
    if (!coincidePorId && !coincidePorFecha) continue;

    var tipo = row[2] ? row[2].toString().toUpperCase() : "";
    var cuenta = row[4] ? row[4].toString() : "";
    var monto = limpiarNumero(row[5]);
    var montoNeto = limpiarNumero(row[7]);
    var comision = limpiarNumero(row[8]);
    var concepto = row[9] ? row[9].toString() : "";
    var categoria = row[12] ? row[12].toString() : "";
    var marca = row[13] ? row[13].toString().toUpperCase() : "";
    var origenFondos = row[14] ? row[14].toString().toUpperCase() : "ACUMULADO";

    if (tipo.indexOf("CIERRE_POS") === 0) {
      distribucion.push({ cuenta: cuenta, metodo: "POS", monto: monto, montoNeto: montoNeto, comision: comision, concepto: concepto });
    } else if (tipo.indexOf("CIERRE_PAGO_MOVIL") === 0) {
      distribucion.push({ cuenta: cuenta, metodo: "PM", monto: monto, montoNeto: montoNeto, comision: 0, concepto: concepto });
    } else if (tipo.indexOf("INGRESO") === 0 && marca === "S") {
      distribucion.push({ cuenta: cuenta, metodo: "VENTA_DIA", monto: monto, montoNeto: montoNeto, comision: 0, concepto: concepto });
    } else if (tipo.indexOf("EGRESO") === 0 || tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 || tipo.indexOf("PRESTAMO") === 0 || tipo.indexOf("TRASPASO") === 0 || tipo.indexOf("FALTANTE") === 0) {
      var item = {
        idTx: idTx, tipo: tipo, cuenta: cuenta, monto: monto,
        montoNeto: montoNeto, comision: comision, concepto: concepto,
        categoria: categoria, origenFondos: origenFondos
      };
      if (origenFondos === "VENTA_DIA") {
        gastosVenta.push(item);
      } else if (tipo.indexOf("TRASPASO") !== 0) {
        gastosAcumulado.push(item);
      }
    }
  }

  var distribucionPorCuenta = {};
  var totalDistribucion = 0;
  for (var d = 0; d < distribucion.length; d++) {
    var itD = distribucion[d];
    var cta = itD.cuenta;
    if (!distribucionPorCuenta[cta]) {
      distribucionPorCuenta[cta] = { cuenta: cta, pos: 0, pm: 0, total: 0, items: [] };
    }
    var neto = itD.montoNeto > 0 ? itD.montoNeto : itD.monto;
    if (itD.metodo === "POS") distribucionPorCuenta[cta].pos += neto;
    else if (itD.metodo === "PM") distribucionPorCuenta[cta].pm += neto;
    else distribucionPorCuenta[cta].pos += neto;

    distribucionPorCuenta[cta].total += neto;
    distribucionPorCuenta[cta].items.push({ metodo: itD.metodo, monto: neto, concepto: itD.concepto || "" });
    totalDistribucion += neto;
  }

  var gastosVentaPorCat = {};
  var totalGastosVenta = 0;
  for (var gv = 0; gv < gastosVenta.length; gv++) {
    var itG = gastosVenta[gv];
    var cat = itG.categoria || "OTROS";
    var montoGasto = itG.montoNeto + itG.comision;
    if (!gastosVentaPorCat[cat]) gastosVentaPorCat[cat] = { categoria: cat, monto: 0, items: [] };
    gastosVentaPorCat[cat].monto += montoGasto;
    gastosVentaPorCat[cat].items.push(itG);
    totalGastosVenta += montoGasto;
  }

  var gastosAcumPorCat = {};
  var totalGastosAcum = 0;
  for (var ga = 0; ga < gastosAcumulado.length; ga++) {
    var itA = gastosAcumulado[ga];
    var cat2 = itA.categoria || "OTROS";
    var montoGasto2 = itA.montoNeto + itA.comision;
    if (!gastosAcumPorCat[cat2]) gastosAcumPorCat[cat2] = { categoria: cat2, monto: 0, items: [] };
    gastosAcumPorCat[cat2].monto += montoGasto2;
    gastosAcumPorCat[cat2].items.push(itA);
    totalGastosAcum += montoGasto2;
  }

  var arrDistribucion = [];
  for (var k1 in distribucionPorCuenta) arrDistribucion.push(distribucionPorCuenta[k1]);
  var arrGastosVenta = [];
  for (var k2 in gastosVentaPorCat) arrGastosVenta.push(gastosVentaPorCat[k2]);
  var arrGastosAcum = [];
  for (var k3 in gastosAcumPorCat) arrGastosAcum.push(gastosAcumPorCat[k3]);

  var pendientes = [];
  var totalPendientes = 0;
  var sheetCP = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (sheetCP) {
    var lastCP = sheetCP.getLastRow();
    if (lastCP >= 2) {
      var dataCP = sheetCP.getRange(2, 1, lastCP - 1, 12).getValues();
      for (var p = 0; p < dataCP.length; p++) {
        var estadoP = dataCP[p][8] ? dataCP[p][8].toString().toUpperCase() : "";
        if (estadoP !== "PENDIENTE") continue;
        var montoP = limpiarNumero(dataCP[p][6]);
        var monedaP = dataCP[p][7] ? dataCP[p][7].toString().toUpperCase() : "BS";
        pendientes.push({ tercero: dataCP[p][4] ? dataCP[p][4].toString() : "", concepto: dataCP[p][5] ? dataCP[p][5].toString() : "", monto: montoP, moneda: monedaP });
        if (monedaP === "BS") totalPendientes += montoP;
      }
    }
  }

  var ventaTotal = ventaTotalPayload;
  var descuadreCierre = descuadrePayload;
  var tasaBCV = tasaBCVPayload;
  var tasaUSDT = 0;
  var horaCierre = "";
  var sheetCierres = ss.getSheetByName("HISTORIAL_CIERRES");
  if (sheetCierres) {
    var lastC = sheetCierres.getLastRow();
    if (lastC >= 2) {
      var dataC = sheetCierres.getRange(2, 1, lastC - 1, 12).getValues();
      for (var c2 = 0; c2 < dataC.length; c2++) {
        if (dataC[c2][0].toString().trim() === idCierre) {
          ventaTotal = limpiarNumero(dataC[c2][3]);
          descuadreCierre = limpiarNumero(dataC[c2][7]);
          tasaBCV = limpiarNumero(dataC[c2][10]);
          tasaUSDT = limpiarNumero(dataC[c2][11]);
          try {
            var vfh = dataC[c2][1];
            if (vfh instanceof Date) horaCierre = Utilities.formatDate(vfh, tz, "HH:mm");
            else {
              var matchH = vfh.toString().match(/(\d{1,2}):(\d{2})/);
              if (matchH) horaCierre = matchH[0];
            }
          } catch (e) {}
          break;
        }
      }
    }
  }

  return {
    status: "SUCCESS", idCierre: idCierre, distribucion: arrDistribucion, gastosVenta: arrGastosVenta, gastosAcumulado: arrGastosAcum,
    totalDistribucion: totalDistribucion, totalGastosVenta: totalGastosVenta, totalGastosAcumulado: totalGastosAcum,
    ventaTotal: ventaTotal, descuadreCierre: descuadreCierre, tasaBCV: tasaBCV, tasaUSDT: tasaUSDT, horaCierre: horaCierre,
    pendientes: pendientes, totalPendientes: totalPendientes
  };
}

function _normalizarFecha(valor, tz) {
  if (!valor) return "";
  if (valor instanceof Date) {
    return Utilities.formatDate(valor, tz || "America/Caracas", "yyyy-MM-dd");
  }
  var str = valor.toString().trim();
  if (str === "") return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.substring(0, 10);
  var partesFecha = str.split(" ")[0];
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(partesFecha)) {
    var p = partesFecha.split("/");
    var dd = p[0].length === 1 ? "0" + p[0] : p[0];
    var mm = p[1].length === 1 ? "0" + p[1] : p[1];
    return p[2] + "-" + mm + "-" + dd;
  }
  return str.substring(0, 10);
}

function obtenerCierresDelRango(payload) {
  var desde = "";
  var hasta = "";
  if (payload) {
    desde = (payload.fechaDesde || "").toString().trim();
    hasta = (payload.fechaHasta || "").toString().trim();
  }
  if (desde === "" || hasta === "") {
    var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    desde = hoy; hasta = hoy;
  }

  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("HISTORIAL_CIERRES");
  if (!sheet) return { status: "ERROR", cierres: [] };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", cierres: [] };

  var tz = "America/Caracas";
  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var cierres = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idCierre = row[0] ? row[0].toString().trim() : "";
    if (idCierre === "") continue;

    var f = _normalizarFecha(row[1], tz);
    if (!f || f < desde || f > hasta) continue;

    cierres.push({
      idCierre: idCierre, fecha: f,
      montoVentaUSD: limpiarNumero(row[2]), ventaEsperadaBs: limpiarNumero(row[3]),
      ventaUSDT: limpiarNumero(row[4]), totalEquivalenteBs: limpiarNumero(row[5]),
      totalCobradoUSD: limpiarNumero(row[6]), descuadreBs: limpiarNumero(row[7]),
      estado: row[8] ? row[8].toString() : "CERRADO", observacion: row[9] ? row[9].toString() : "",
      tasaUSD: limpiarNumero(row[10]), tasaUSDT: limpiarNumero(row[11])
    });
  }

  cierres.reverse();
  return { status: "SUCCESS", fechaDesde: desde, fechaHasta: hasta, cierres: cierres, cantidad: cierres.length };
}

function obtenerHistorialPrestamos(payload) {
  var cedula = "";
  if (payload) cedula = (payload.cedula || "").toString().trim();
  if (cedula === "") return { status: "ERROR", mensaje: "Falta cédula", historial: [], deudaActual: 0 };

  var cedulaClean = cedula.replace(/[^0-9]/g, "");
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) return { status: "ERROR", historial: [], deudaActual: 0 };

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", historial: [], deudaActual: 0 };

  var tz = "America/Caracas";
  var data = sheetHist.getRange(2, 1, lastRow - 1, 16).getValues();
  var historial = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0) continue;

    var categoria = row[12] ? row[12].toString().toUpperCase() : "";
    if (categoria !== "PRESTAMO_TRABAJADOR") continue;

    var concepto = row[9] ? row[9].toString() : "";
    if (concepto.indexOf(cedulaClean) === -1) continue;

    var f = _normalizarFecha(row[1], tz);
    var monto = limpiarNumero(row[5]);
    var montoNeto = limpiarNumero(row[7]);

    historial.push({ idTx: idTx, fecha: f, monto: montoNeto > 0 ? montoNeto : monto, concepto: concepto });
  }

  historial.reverse();
  var deudaActual = 0;
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL") || ss.getSheetByName("TRABAJADORES") || ss.getSheetByName("PERSONAL");
  if (sheetTrab) {
    var dataT = sheetTrab.getDataRange().getValues();
    for (var j = 1; j < dataT.length; j++) {
      var cedT = (dataT[j][2] || dataT[j][0] || "").toString().replace(/[^0-9]/g, "");
      if (cedT === cedulaClean) {
        deudaActual = limpiarNumero(dataT[j][9] || 0);
        break;
      }
    }
  }

  return { status: "SUCCESS", cedula: cedula, historial: historial, deudaActual: deudaActual, cantidad: historial.length };
}

function _normCuenta(s) { return (s || "").toString().toUpperCase().replace(/[_ ]/g, "").trim(); }

function _parseCuentasMulti(str) {
  var res = [];
  if (!str) return res;
  var partes = str.toString().split("|");
  for (var i = 0; i < partes.length; i++) {
    var m = partes[i].trim().match(/^([^:]+):\s*\+?\s*([\d.,]+)\s*([A-Z]{2,4})?/);
    if (!m) continue;
    var monto = limpiarNumero(m[2]);
    if (monto > 0 && m[1].toLowerCase().indexOf("comisión") !== 0 && m[1].toLowerCase().indexOf("comision") !== 0) {
      res.push({ cuenta: m[1].trim(), monto: monto, moneda: (m[3] || "BS").toUpperCase() });
    }
  }
  return res;
}

function _deltasDeMovimiento(mov, cuentaNorm) {
  var deltas = [];
  var tipo = mov.tipo;

  if (tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0) {
    _parseCuentasMulti(mov.concepto).forEach(function(p) {
      if (_normCuenta(p.cuenta) === cuentaNorm) deltas.push(-p.monto);
    });
    return deltas;
  }
  if (tipo.indexOf("COMPRA_DIVISA") === 0) {
    var cd = _extraerDatosCompraDivisa_(mov);
    if (_normCuenta(mov.origen) === cuentaNorm && _normCuenta(mov.origen) !== "CRUCEDEUDA") {
      deltas.push(-cd.debitoOrigen);
    }
    if (_normCuenta(mov.destino) === cuentaNorm && cd.montoDivisa > 0) {
      deltas.push(cd.montoDivisa);
    }
    return deltas;
  }
  if (tipo.indexOf("TRASPASO") === 0) {
    var enviado = limpiarNumero((mov.concepto.match(/Enviado:\s*([\d.,]+)/) || [0, mov.monto])[1]);
    var recibido = limpiarNumero((mov.concepto.match(/Recibido:\s*([\d.,]+)/) || [0, mov.montoNeto])[1]);
    var com = limpiarNumero((mov.concepto.match(/Com:\s*([\d.,]+)/) || [0, 0])[1]);
    if (_normCuenta(mov.origen) === cuentaNorm) deltas.push(-(enviado + com));
    if (_normCuenta(mov.destino) === cuentaNorm) deltas.push(recibido);
    return deltas;
  }
  if (tipo.indexOf("CIERRE_POS") === 0 || tipo.indexOf("CIERRE_PAGO_MOVIL") === 0) {
    if (_normCuenta(mov.destino) === cuentaNorm) deltas.push(mov.monto);
    return deltas;
  }
  if (tipo.indexOf("INGRESO") === 0) {
    var partesI = _parseCuentasMulti(mov.destino);
    if (partesI.length > 0) partesI.forEach(function(p) { if (_normCuenta(p.cuenta) === cuentaNorm) deltas.push(p.monto); });
    else if (_normCuenta(mov.destino) === cuentaNorm) deltas.push(mov.monto);
    return deltas;
  }
  if (tipo.indexOf("EGRESO") === 0 || tipo.indexOf("CARGO") === 0 || tipo.indexOf("PRESTAMO") === 0 || tipo.indexOf("FALTANTE") === 0) {
    var partesE = _parseCuentasMulti(mov.origen);
    if (partesE.length > 0) {
      partesE.forEach(function(p, idx) {
        if (_normCuenta(p.cuenta) === cuentaNorm) {
          var d = -p.monto;
          if (idx === 0 && mov.comision > 0) {
            var comApl = mov.comision;
            if (p.moneda === "USD" && mov.tasaUSD > 0) comApl = mov.comision / mov.tasaUSD;
            else if (p.moneda === "USDT" && mov.tasaUSDT > 0) comApl = mov.comision / mov.tasaUSDT;
            d -= comApl;
          }
          deltas.push(d);
        }
      });
    } else if (_normCuenta(mov.origen) === cuentaNorm) deltas.push(-mov.monto);
    return deltas;
  }
  return deltas;
}

function obtenerConciliacionPorCuenta(payload) {
  var desde = _normalizarFecha((payload.fechaDesde || "").toString().trim(), "America/Caracas");
  var hasta = _normalizarFecha((payload.fechaHasta || "").toString().trim(), "America/Caracas");
  if (desde === "" || hasta === "") {
    var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    desde = hoy; hasta = hoy;
  }

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetSaldos || !sheetHist) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var saldosActuales = {};
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var i = 0; i < dataS.length; i++) {
      var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
      if (cta) saldosActuales[cta] = limpiarNumero(dataS[i][1]);
    }
  }

  var tz = "America/Caracas";
  var lastH = sheetHist.getLastRow();
  var movimientos = [];
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var j = 0; j < dataH.length; j++) {
      var row = dataH[j];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0) continue;
      var f = _normalizarFecha(row[1], tz);
      if (f === "") continue;
      movimientos.push({
        fecha: f, tipo: row[2] ? row[2].toString().toUpperCase() : "",
        origen: row[3] ? row[3].toString() : "", destino: row[4] ? row[4].toString() : "",
        monto: limpiarNumero(row[5]),
        moneda: row[6] ? row[6].toString().toUpperCase().trim() : "BS",
        montoNeto: limpiarNumero(row[7]),
        comision: limpiarNumero(row[8]),
        concepto: row[9] ? row[9].toString() : "", categoria: row[12] ? row[12].toString() : "",
        tasaUSD: limpiarNumero(row[10]), tasaUSDT: limpiarNumero(row[11])
      });
    }
  }

  var tasaRango = 0;
  for (var tr = 0; tr < movimientos.length; tr++) {
    var mv = movimientos[tr];
    if (mv.fecha >= desde && mv.fecha <= hasta && mv.tasaUSD > 0) { tasaRango = mv.tasaUSD; break; }
  }
  if (tasaRango === 0) {
    for (var tr2 = movimientos.length - 1; tr2 >= 0; tr2--) {
      if (movimientos[tr2].tasaUSD > 0) { tasaRango = movimientos[tr2].tasaUSD; break; }
    }
  }
  if (tasaRango === 0) {
    var cfg = obtenerTasasConfig();
    if (cfg && cfg.tasas && cfg.tasas.BCV) tasaRango = cfg.tasas.BCV;
  }

  var resultado = [];
  for (var k = 0; k < Object.keys(saldosActuales).length; k++) {
    var cuenta = Object.keys(saldosActuales)[k];
    var cuentaNorm = _normCuenta(cuenta);
    var saldoActual = saldosActuales[cuenta];
    var ingresosRango = 0, egresosRango = 0, ajustePosterior = 0, movsCuenta = [];

    for (var m = 0; m < movimientos.length; m++) {
      var mov = movimientos[m];
      var esEnRango = (mov.fecha >= desde && mov.fecha <= hasta);
      var esPosterior = (mov.fecha > hasta);
      if (!esEnRango && !esPosterior) continue;

      var deltas = _deltasDeMovimiento(mov, cuentaNorm);
      if (deltas.length === 0) continue;

      var deltaTotal = 0;
      for (var d = 0; d < deltas.length; d++) deltaTotal += deltas[d];

      if (esEnRango) {
        if (deltaTotal > 0) ingresosRango += deltaTotal;
        else egresosRango += Math.abs(deltaTotal);
        movsCuenta.push({
          fecha: mov.fecha, tipo: mov.tipo, concepto: mov.concepto, categoria: mov.categoria,
          monto: Math.abs(deltaTotal), signo: deltaTotal > 0 ? 1 : -1,
          tasaUSD: mov.tasaUSD > 0 ? mov.tasaUSD : tasaRango, tasaUSDT: mov.tasaUSDT
        });
      } else {
        ajustePosterior += deltaTotal;
      }
    }

    var saldoFinalRango = saldoActual - ajustePosterior;
    var saldoInicioRango = saldoFinalRango - ingresosRango + egresosRango;

    resultado.push({
      cuenta: cuenta, saldoInicio: saldoInicioRango, ingresos: ingresosRango, egresos: egresosRango,
      esperado: saldoFinalRango, saldoActual: saldoActual, tasaUSD: tasaRango, movimientos: movsCuenta
    });
  }

  return { status: "SUCCESS", fechaDesde: desde, fechaHasta: hasta, tasaUSD: tasaRango, cuentas: resultado };
}

// ============================================================================
// 11. NÓMINA Y GESTIÓN DE TRABAJADORES
// ============================================================================

function procesarOperacionTrabajador(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var fechaOp = payload.fechaOperacion || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var cedulaBuscada = (payload.cedula || "").toString().trim();

  if (cedulaBuscada !== "") {
    var d = new Date(fechaOp + "T12:00:00");
    var diaSemana = d.getDay() || 7;
    d.setDate(d.getDate() - diaSemana + 1);
    var lunesStr = Utilities.formatDate(d, "America/Caracas", "yyyy-MM-dd");
    d.setDate(d.getDate() + 6);
    var domingoStr = Utilities.formatDate(d, "America/Caracas", "yyyy-MM-dd");

    var histData = sheetHistorial.getDataRange().getValues();
    for (var h = 1; h < histData.length; h++) {
      var rowH = histData[h];
      var tipoH = rowH[2] ? rowH[2].toString().toUpperCase() : "";
      if (tipoH === "PAGO_NOMINA" || tipoH === "LIQUIDACION_FINAL") {
        var fRow = _normalizarFecha(rowH[1], "America/Caracas");
        if (fRow >= lunesStr && fRow <= domingoStr && (rowH[9] || "").toString().indexOf(cedulaBuscada) !== -1) {
          return { status: "ERROR", mensaje: "Este trabajador ya fue pagado en esta semana (" + lunesStr + " al " + domingoStr + ")." };
        }
      }
    }
  }

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    for (var hi = Math.max(1, histCheck.length - 100); hi < histCheck.length; hi++) {
      if ((histCheck[hi][9] || "").toString().indexOf("IDEMP:" + idempotenciaKey) !== -1) {
        return { status: "SUCCESS", exito: true, idTx: histCheck[hi][0].toString(), mensaje: "Ya registrado", duplicado: true };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoBsNeto = limpiarNumero(payload.montoBsNeto || payload.montoBsCalculado || 0);
  var tasaUSD = limpiarNumero(payload.tasaUSD || 0);
  var tipoOperacion = payload.tipoOperacion || "PAGO_NOMINA";
  var cedula = payload.cedula || "";
  var nombre = payload.nombre || "";
  var esLiquidacion = tipoOperacion.toUpperCase().indexOf("LIQUIDACI") !== -1 || tipoOperacion.toUpperCase().indexOf("FINIQUITO") !== -1;
  var descuentoDeudaUSD = limpiarNumero(payload.descuentoDeuda || 0);
  var descuentoFaltasUSD = limpiarNumero(payload.descuentoFaltas || 0);
  var nuevaDeuda = limpiarNumero(payload.nuevoSaldoDeuda || 0);
  var fuentes = payload.fuentesPago;

  if (!fuentes || !Array.isArray(fuentes) || fuentes.length === 0) return { status: "ERROR", mensaje: "Debes agregar al menos una fuente de pago." };

  var sumaFuentes = 0;
  for (var fi = 0; fi < fuentes.length; fi++) { sumaFuentes += limpiarNumero(fuentes[fi].monto || 0); }
  if (Math.abs(sumaFuentes - montoBsNeto) > 0.01) return { status: "ERROR", mensaje: "Suma de fuentes no coincide con el neto." };

  var descripcionFuentes = [];
  var filasHistorial = [];

  var origenFondos = (payload.origenFondos || "ACUMULADO").toString().toUpperCase();
  var conceptoBase = (esLiquidacion ? "LIQUIDACIÓN FINAL - " : "PAGO NÓMINA - ") + tipoOperacion + ": " + nombre + " (V-" + cedula + ")";
  if (idempotenciaKey !== "") conceptoBase += " | IDEMP:" + idempotenciaKey;
  if (descuentoDeudaUSD > 0.01) conceptoBase += " | Desc. préstamo: $" + descuentoDeudaUSD.toFixed(2) + " USD";
  if (descuentoFaltasUSD > 0.01) conceptoBase += " | Desc. faltas: $" + descuentoFaltasUSD.toFixed(2) + " USD";

  for (var fi2 = 0; fi2 < fuentes.length; fi2++) {
    var cuentaF = (fuentes[fi2].cuenta || "").toString().trim();
    var montoF = limpiarNumero(fuentes[fi2].monto || 0);
    var metodoF = (fuentes[fi2].metodo || "EFECTIVO").toString().toUpperCase();
    if (cuentaF === "" || montoF <= 0) continue;

    var comisionF = metodoF === "EFECTIVO" ? 0 : montoF * 0.003;
    var totalDebitarF = montoF + comisionF;

    if (obtenerSaldoCuenta(sheetSaldos, cuentaF) < totalDebitarF) {
      return { status: "ERROR", mensaje: "Fondos insuficientes en " + cuentaF };
    }

    actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaF, totalDebitarF, false);
    descripcionFuentes.push(cuentaF + ": " + montoF.toFixed(2));

    var idTxPart = fi2 === 0 ? idTx : "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
    var conceptoPart = conceptoBase + " | " + cuentaF + ": " + montoF.toFixed(2);

    filasHistorial.push([
      idTxPart, new Date(), esLiquidacion ? "LIQUIDACION_FINAL" : "PAGO_NOMINA",
      cuentaF, "PERSONAL", totalDebitarF, "BS", montoF, comisionF,
      conceptoPart, tasaUSD, 0, esLiquidacion ? "LIQUIDACION" : "NOMINA", "N", origenFondos, "",
      tasaUSD, "BCV", montoF
    ]);
  }

  if (filasHistorial.length > 0) {
    var lastHRow = sheetHistorial.getLastRow();
    var targetRow = lastHRow === 0 ? 1 : lastHRow + 1;
    sheetHistorial.getRange(targetRow, 1, filasHistorial.length, filasHistorial[0].length).setValues(filasHistorial);
  }

  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL") || ss.getSheetByName("TRABAJADORES") || ss.getSheetByName("PERSONAL");
  if (sheetTrab) {
    var data = sheetTrab.getDataRange().getValues();
    var cedulaBuscadaClean = cedula.toString().replace(/[^0-9]/g, "");
    for (var i = 1; i < data.length; i++) {
      var cedulaFila = (data[i][2] || data[i][0] || "").toString().replace(/[^0-9]/g, "");
      if (cedulaFila === cedulaBuscadaClean && cedulaBuscadaClean !== "") {
        if (!esLiquidacion && descuentoDeudaUSD > 0) {
          var deudaActualEnHoja = limpiarNumero(data[i][9] || 0);
          var nuevaDeudaCalculada = deudaActualEnHoja - descuentoDeudaUSD;
          if (nuevaDeudaCalculada < 0) nuevaDeudaCalculada = 0;
          sheetTrab.getRange(i + 1, 10).setValue(nuevaDeudaCalculada);
          nuevaDeuda = nuevaDeudaCalculada;
        }
        if (esLiquidacion) {
          sheetTrab.getRange(i + 1, 9).setValue("INACTIVO");
          sheetTrab.getRange(i + 1, 12).setValue(payload.fechaEgreso || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd"));
          sheetTrab.getRange(i + 1, 10).setValue(0);
        }
        break;
      }
    }
  }

   try {
    var sheetRecibos = ss.getSheetByName("RECIBOS_DETALLE");
    if (!sheetRecibos) {
      sheetRecibos = ss.insertSheet("RECIBOS_DETALLE");
      sheetRecibos.appendRow(["ID_TX", "FECHA", "CEDULA", "TIPO", "DETALLE_JSON"]);
    }

    var montoBrutoUsd = limpiarNumero(payload.montoBruto || 0);
    var montoNetoUsd = limpiarNumero(payload.montoTotal || 0);
    var descDeudaUsd = limpiarNumero(payload.descuentoDeuda || 0);
    var descFaltasUsd = limpiarNumero(payload.descuentoFaltas || 0);
    var retenidoPrestUsd = limpiarNumero(payload.retenidoPrestacionesUsd || 0);
    var remanentePrestUsd = _r2(Math.max(
      0,
      montoBrutoUsd - montoNetoUsd - descDeudaUsd - descFaltasUsd - retenidoPrestUsd
    ));

    var reciboData = {
      idTx: idTx,
      tipo: tipoOperacion,
      nombre: nombre,
      cedula: cedula,
      cuenta: descripcionFuentes.join(" | "),
      detSemana: limpiarNumero(payload.detSemana || 0),
      detPrestaciones: limpiarNumero(payload.detPrestaciones || 0),
      detVacaciones: limpiarNumero(payload.detVacaciones || 0),
      detUtilidades: limpiarNumero(payload.detUtilidades || 0),
      detAyudaFamiliar: limpiarNumero(payload.detAyudaFamiliar || 0),
      detBonoAlimenticio: limpiarNumero(payload.detBonoAlimenticio || 0),
      detComision: limpiarNumero(payload.detComision || 0),
      totalSalarial: limpiarNumero(payload.totalSalarial || 0),
      totalNoSalarial: limpiarNumero(payload.totalNoSalarial || 0),
      montoBrutoUSD: montoBrutoUsd,
      descuentoDeuda: descDeudaUsd,
      descuentoFaltas: descFaltasUsd,
      deudaAnterior: limpiarNumero(payload.deudaAnterior || 0),
      montoUSD: montoNetoUsd,
      montoBs: montoBsNeto,
      tasa: tasaUSD,
      nuevoSaldoDeuda: nuevaDeuda,
      fecha: Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd HH:mm:ss"),
      antiguedad: payload.antiguedad || "",
      fechaEgreso: payload.fechaEgreso || "",
      textoLegal: payload.notaLegal || (esLiquidacion
        ? "HE RECIBIDO A MI ENTERA SATISFACCIÓN EL PAGO DE MI LIQUIDACIÓN"
        : "HE RECIBIDO A MI ENTERA SATISFACCIÓN POR MI SEMANA DE TRABAJO"),
      notaLegalBono: payload.notaLegalBono || null,
      adicionales: payload.adicionales || [],
      retenidoPrestacionesUsd: retenidoPrestUsd,
      remanentePrestacionesUsd: remanentePrestUsd,
      brutoCalculadoUsd: montoBrutoUsd
    };

    sheetRecibos.appendRow([
      idTx,
      reciboData.fecha,
      cedula,
      esLiquidacion ? "LIQUIDACION_FINAL" : "PAGO_NOMINA",
      JSON.stringify(reciboData)
    ]);
  } catch (errRecibo) {
    Logger.log("Error guardando recibo: " + errRecibo);
  }

  return { status: "SUCCESS", exito: true, idTx: idTx, mensaje: "Pago registrado correctamente" };
} 

function obtenerDetalleRecibo(payload) {
  var idTx = payload ? (payload.idTx || payload.id || "").toString().trim().toUpperCase() : "";
  if (idTx === "") return { status: "ERROR", mensaje: "Falta idTx" };

  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("RECIBOS_DETALLE");
  if (!sheet) return { status: "ERROR", mensaje: "No existe la hoja RECIBOS_DETALLE" };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "ERROR", mensaje: "No hay recibos guardados" };

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  for (var i = 0; i < data.length; i++) {
    if ((data[i][0] || "").toString().trim().toUpperCase() === idTx) {
      try { return { status: "SUCCESS", exito: true, recibo: JSON.parse(data[i][4] || "{}") }; } catch (e) { return { status: "ERROR", mensaje: "Error al parsear JSON" }; }
    }
  }
  return { status: "ERROR", mensaje: "Recibo no encontrado para el idTx: " + idTx };
}

function registrarNuevoTrabajador(payload) {
  var ss = obtenerSpreadsheet();
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  if (!sheetTrab) return { status: "ERROR", mensaje: "No existe NOMINA_PERSONAL" };

  var cedula = (payload.cedula || "").toString().trim();
  var nombre = (payload.nombre || "").toString().trim().toUpperCase();
  var cargo = (payload.cargo || "").toString().trim();
  var fechaIngreso = (payload.fechaIngreso || "").toString().trim();
  var sueldoBase = limpiarNumero(payload.sueldoBase || 0);
  var ayudaFamiliar = limpiarNumero(payload.ayudaFamiliar || 0);
  var frecuencia = (payload.frecuencia || "Semanal").toString().trim();
  var bonoAlimenticio = limpiarNumero(payload.bonoAlimenticio || 0);

  if (cedula === "" || nombre === "") {
    return { status: "ERROR", mensaje: "La cédula y el nombre son obligatorios." };
  }

  var data = sheetTrab.getDataRange().getValues();
  var cedulaClean = cedula.replace(/[^0-9]/g, "");
  for (var i = 1; i < data.length; i++) {
    var cedFila = (data[i][2] || data[i][0] || "").toString().replace(/[^0-9]/g, "");
    if (cedFila === cedulaClean && cedulaClean !== "") {
      return { status: "ERROR", mensaje: "Ya existe un trabajador con esta cédula." };
    }
  }

  sheetTrab.appendRow([
    "",
    nombre,
    cedula,
    cargo,
    fechaIngreso,
    sueldoBase,
    ayudaFamiliar,
    frecuencia,
    "ACTIVO",
    0,
    bonoAlimenticio,
    "",
    "[]"
  ]);

  return { status: "SUCCESS", exito: true, mensaje: "Trabajador registrado exitosamente." };
}

function darDeBajaTrabajador(payload) {
  var ss = obtenerSpreadsheet();
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  if (!sheetTrab) return { status: "ERROR", mensaje: "No existe NOMINA_PERSONAL" };

  var cedula = (payload.cedula || "").toString().replace(/[^0-9]/g, "");
  var fechaEgreso = (payload.fechaEgreso || "").toString().trim();

  if (cedula === "" || fechaEgreso === "") {
    return { status: "ERROR", mensaje: "Faltan datos para procesar la baja." };
  }

  var data = sheetTrab.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var cedFila = (data[i][2] || data[i][0] || "").toString().replace(/[^0-9]/g, "");
    if (cedFila === cedula) {
      sheetTrab.getRange(i + 1, 9).setValue("INACTIVO");
      sheetTrab.getRange(i + 1, 12).setValue(fechaEgreso);
      return { status: "SUCCESS", exito: true, mensaje: "Trabajador dado de baja correctamente." };
    }
  }

  return { status: "ERROR", mensaje: "Trabajador no encontrado." };
}

function _resolverTasas(payload) {
  var fechaOp = payload.fechaOperacion || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var tasaUSD = limpiarNumero(payload.tasaUSD || 0);
  var tasaUSDT = limpiarNumero(payload.tasaUSDT || 0);

  if (fechaOp < hoy) {
    var tasaHist = obtenerTasaPorFecha(fechaOp);
    if (tasaHist && tasaHist.BCV > 0) {
      tasaUSD = tasaHist.BCV;
      tasaUSDT = tasaHist.USDT;
    }
  }
  return { tasaUSD: tasaUSD, tasaUSDT: tasaUSDT };
}

// ============================================================================
// 12. ESTADÍSTICAS
// ============================================================================

function _calcularEstadisticasRango(desde, hasta) {
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetDif = ss.getSheetByName("DIFERENCIAS_CAMBIARIAS");

  var resultado = {
    ventas: 0, comisiones: 0, ventasNetas: 0,
    proveedores: 0, personal: 0, nomina: 0, servicios: 0, otros: 0, comprasDivisa: 0,
    totalEgresos: 0, gastosNoOperativos: 0,
    perdidaCambiariaUSD: 0, perdidaCambiariaBs: 0,
    ganancia: 0, margen: 0, movimientos: 0
  };

  if (!sheetHist) return resultado;
  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return resultado;

  var tz = "America/Caracas";
  var data = sheetHist.getRange(2, 1, lastRow - 1, 19).getValues();

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

    var f = _normalizarFecha(row[1], tz);
    if (f === "" || f < desde || f > hasta) continue;

    resultado.movimientos++;
    var tipo = row[2] ? row[2].toString().toUpperCase() : "";
    if (tipo === "OBSERVACION") continue;

    var monto = limpiarNumero(row[5]);
    var montoNeto = limpiarNumero(row[7]);
    var comision = limpiarNumero(row[8]);
    var concepto = row[9] ? row[9].toString().toUpperCase() : "";
    var categoria = row[12] ? row[12].toString().toUpperCase() : "";
    var montoBsCol = (row[18] !== undefined && row[18] !== "") ? limpiarNumero(row[18]) : 0;

    var esIngreso = tipo.indexOf("INGRESO") === 0 || tipo.indexOf("CIERRE") === 0;

    if (esIngreso) {
      var esVentaReal = (tipo.indexOf("CIERRE") === 0) ||
                        (tipo === "INGRESO" && (categoria === "VENTA" || categoria === "VENTAS"));

      if (esVentaReal) {
        var brutoBs = (montoNeto > 0 ? montoNeto : monto) + comision;
        resultado.ventas += brutoBs;
        resultado.comisiones += comision;
      }
    } else {
      var neto = montoBsCol > 0 ? montoBsCol : (montoNeto > 0 ? montoNeto : monto);

      if (tipo.indexOf("TRASPASO") === 0) {
        resultado.gastosNoOperativos += comision;
        continue;
      }

      if (tipo.indexOf("PRESTAMO") === 0 || categoria === "PRESTAMO_TRABAJADOR") continue;
      if (categoria === "GASTOS_BANCARIOS" && concepto.indexOf("COMISIÓN CIERRE") !== -1) continue;

      if (tipo.indexOf("COMPRA_DIVISA") === 0) {
        if (comision > 0) resultado.gastosNoOperativos += comision;
        continue;
      }

      if (categoria === "GASTO_FINANCIERO" || categoria === "IMPUESTOS" || categoria === "AJUSTE_CAJA" || categoria === "RETIRO_DUENO" || categoria === "GASTOS_PERSONALES") {
        resultado.gastosNoOperativos += neto;
      } else if (tipo.indexOf("NOMINA") !== -1 || tipo.indexOf("LIQUIDACION") !== -1 || tipo.indexOf("PAGO_NOMINA") !== -1) {
        resultado.nomina += neto;
        resultado.totalEgresos += neto;
      } else if (categoria === "PERSONAL") {
        resultado.personal += neto;
        resultado.totalEgresos += neto;
      } else if (categoria === "PROVEEDORES" || categoria === "PAGO A PROVEEDORES") {
        resultado.proveedores += neto;
        resultado.totalEgresos += neto;
      } else if (categoria === "SERVICIOS" || categoria === "SERVICIOS BÁSICOS" || categoria === "ALQUILER") {
        resultado.servicios += neto;
        resultado.totalEgresos += neto;
      } else {
        resultado.otros += neto;
        resultado.totalEgresos += neto;
      }
    }
  }

  if (sheetDif) {
    var lastDif = sheetDif.getLastRow();
    if (lastDif >= 2) {
      var dataDif = sheetDif.getRange(2, 1, lastDif - 1, 8).getValues();
      for (var d = 0; d < dataDif.length; d++) {
        var fechaDif = _normalizarFecha(dataDif[d][1], tz);
        if (fechaDif >= desde && fechaDif <= hasta) {
          var difUsd = limpiarNumero(dataDif[d][7]);
          var tasaCierre = limpiarNumero(dataDif[d][3]);
          resultado.perdidaCambiariaUSD += difUsd;
          resultado.perdidaCambiariaBs += (difUsd * tasaCierre);
        }
      }
    }
  }

  resultado.ventasNetas = resultado.ventas - resultado.comisiones;
  resultado.ganancia = resultado.ventasNetas - resultado.totalEgresos - resultado.perdidaCambiariaBs;
  resultado.margen = resultado.ventasNetas > 0 ? (resultado.ganancia / resultado.ventasNetas) * 100 : 0;

  return resultado;
}

function obtenerEstadisticas(payload) {
  var desde = "";
  var hasta = "";
  if (payload) {
    desde = (payload.fechaDesde || "").toString().trim();
    hasta = (payload.fechaHasta || "").toString().trim();
  }
  if (desde === "" || hasta === "") {
    var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    desde = hoy;
    hasta = hoy;
  }

  var actual = _calcularEstadisticasRango(desde, hasta);

  var d1 = new Date(desde + "T12:00:00");
  var d2 = new Date(hasta + "T12:00:00");
  var dias = Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1;
  var prevHasta = new Date(d1.getTime() - 86400000);
  var prevDesde = new Date(prevHasta.getTime() - (dias - 1) * 86400000);
  var prevDesdeStr = Utilities.formatDate(prevDesde, "America/Caracas", "yyyy-MM-dd");
  var prevHastaStr = Utilities.formatDate(prevHasta, "America/Caracas", "yyyy-MM-dd");

  var anterior = _calcularEstadisticasRango(prevDesdeStr, prevHastaStr);

  function varPct(act, ant) {
    if (ant <= 0) return act > 0 ? 100 : 0;
    return ((act - ant) / ant) * 100;
  }

  return {
    status: "SUCCESS",
    fechaDesde: desde,
    fechaHasta: hasta,
    fechaDesdeAnterior: prevDesdeStr,
    fechaHastaAnterior: prevHastaStr,
    actual: actual,
    anterior: anterior,
    variaciones: {
      ventas: varPct(actual.ventas, anterior.ventas),
      egresos: varPct(actual.totalEgresos, anterior.totalEgresos),
      ganancia: varPct(actual.ganancia, anterior.ganancia),
      personal: varPct(actual.personal, anterior.personal),
      nomina: varPct(actual.nomina, anterior.nomina),
      proveedores: varPct(actual.proveedores, anterior.proveedores),
      comisiones: varPct(actual.comisiones, anterior.comisiones),
      servicios: varPct(actual.servicios, anterior.servicios)
    }
  };
}

// ============================================================================
// 13. ESTADO DE CUENTA, ESTADO FINANCIERO Y RESUMEN DIARIO POR CUENTA
// ============================================================================

function _cargarCatalogoCuentas(ss) {
  var sheetCuentas = ss.getSheetByName("CONFIG_CUENTAS");
  var porId = {};
  var nombreAId = {};
  if (!sheetCuentas) return { porId: porId, nombreAId: nombreAId };

  var dataC = sheetCuentas.getDataRange().getValues();
  for (var c = 1; c < dataC.length; c++) {
    var id = (dataC[c][0] || "").toString().trim().toUpperCase();
    var nombre = (dataC[c][1] || "").toString().trim();
    if (id && nombre) {
      porId[id] = { id: id, nombre: nombre };
      nombreAId[nombre.toUpperCase()] = id;
    }
  }
  return { porId: porId, nombreAId: nombreAId };
}

function _resolverIdCuentaFila(idCol, textoCol, catalogo) {
  var idNorm = (idCol || "").toString().trim().toUpperCase();
  if (idNorm && catalogo.porId[idNorm]) return idNorm;

  var txtNorm = (textoCol || "").toString().trim().toUpperCase();
  if (!txtNorm) return "";
  if (catalogo.nombreAId[txtNorm]) return catalogo.nombreAId[txtNorm];

  for (var nom in catalogo.nombreAId) {
    if (txtNorm.indexOf(nom) !== -1) return catalogo.nombreAId[nom];
  }
  return "";
}

function obtenerEstadoCuenta(payload) {
  if (!payload) payload = {};

  var cuentaId = (payload.cuentaId || payload.cuenta || "").toString().trim().toUpperCase();
  var fechaDesde = _normalizarFecha((payload.fechaDesde || "").toString().trim(), "America/Caracas");
  var fechaHasta = _normalizarFecha((payload.fechaHasta || "").toString().trim(), "America/Caracas");

  if (!cuentaId) return { status: "ERROR", mensaje: "Falta cuentaId" };
  if (!fechaDesde || !fechaHasta) return { status: "ERROR", mensaje: "Faltan fechas" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldosHist = ss.getSheetByName("SALDOS_HISTORICOS");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || !sheetSaldosHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias (HISTORIAL, SALDOS_HISTORICOS o CONFIG_CUENTAS)" };
  }

  if (!catalogo.porId[cuentaId] && catalogo.nombreAId[cuentaId]) {
    cuentaId = catalogo.nombreAId[cuentaId];
  }
  if (!catalogo.porId[cuentaId]) {
    return { status: "ERROR", mensaje: "Cuenta no encontrada en el catálogo: " + cuentaId };
  }
  var nombreCuenta = catalogo.porId[cuentaId].nombre;
  var monedaCuenta = monedaDeCuenta(nombreCuenta);

  var saldoInicial = 0;
  var dataSH = sheetSaldosHist.getDataRange().getValues();
  for (var s = 1; s < dataSH.length; s++) {
    if ((dataSH[s][0] || "").toString().trim().toUpperCase() === cuentaId) {
      if (monedaCuenta === "USD") saldoInicial = limpiarNumero(dataSH[s][4]);
      else if (monedaCuenta === "USDT") saldoInicial = limpiarNumero(dataSH[s][5]);
      else saldoInicial = limpiarNumero(dataSH[s][3]);
      break;
    }
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "TIPO_OPERACION_ID") idx["TIPO_OP"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "MONTO_NETO_BS") idx["MONTO_NETO"] = h;
    if (hh === "MONEDA") idx["MONEDA"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "CONCEPTO") idx["CONCEPTO"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
    if (hh === "TASA_USD") idx["TASA_USD"] = h;
    if (hh === "TASA_USDT") idx["TASA_USDT"] = h;
  }

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var movimientos = [];
  var saldoCorriente = saldoInicial;
  var totalIngresos = 0;
  var totalEgresos = 0;

  dataHist.sort(function(a, b) {
    var fa = a[idx["FECHA"]] instanceof Date ? a[idx["FECHA"]].getTime() : new Date(a[idx["FECHA"]]).getTime();
    var fb = b[idx["FECHA"]] instanceof Date ? b[idx["FECHA"]].getTime() : new Date(b[idx["FECHA"]]).getTime();
    return fa - fb;
  });

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (!fechaStr || fechaStr < fechaDesde || fechaStr > fechaHasta) continue;

    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", fila[idx["ORIGEN_TXT"]], catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", fila[idx["DESTINO_TXT"]], catalogo);

    var esOrigen = (ctaO === cuentaId);
    var esDestino = (ctaD === cuentaId);
    if (!esOrigen && !esDestino) continue;

    var tipoOp = idx["TIPO_OP"] !== undefined ? (fila[idx["TIPO_OP"]] || "").toString().trim().toUpperCase() : "";
    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().trim().toUpperCase();
    if (tipoLegacy === "OBSERVACION") continue;

    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var montoNeto = idx["MONTO_NETO"] !== undefined ? limpiarNumero(fila[idx["MONTO_NETO"]]) : 0;
    var monedaFila = idx["MONEDA"] !== undefined ? (fila[idx["MONEDA"]] || "BS").toString().trim().toUpperCase() : "BS";
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var concepto = (fila[idx["CONCEPTO"]] || "").toString().trim();
    var tasaUsdFila = limpiarNumero(fila[idx["TASA_USD"]] || 0);
    var tasaUsdtFila = limpiarNumero(fila[idx["TASA_USDT"]] || 0);

    if (monto <= 0 && montoNeto <= 0 && comision <= 0) continue;

    var efectivo = 0;
    var signo = "";

    if (tipoLegacy.indexOf("COMPRA_DIVISA") === 0) {
      var cd = _extraerDatosCompraDivisa_({
        origen: (fila[idx["ORIGEN_TXT"]] || "").toString(),
        destino: (fila[idx["DESTINO_TXT"]] || "").toString(),
        monto: monto, montoNeto: montoNeto, moneda: monedaFila,
        concepto: concepto, tasa: tasaUsdFila, tasaUSD: tasaUsdFila, tasaUSDT: tasaUsdtFila
      });
      if (esOrigen && !esDestino) {
        efectivo = -cd.debitoOrigen;
        saldoCorriente -= cd.debitoOrigen;
        totalEgresos += cd.debitoOrigen;
        signo = "-";
      } else if (esDestino) {
        efectivo = cd.montoDivisa;
        saldoCorriente += cd.montoDivisa;
        totalIngresos += cd.montoDivisa;
        signo = "+";
      } else {
        continue;
      }
    } else if (tipoLegacy.indexOf("TRASPASO") === 0) {
      if (esOrigen) {
        var mEnv = concepto.match(/Enviado:\s*([\d.,]+)/i);
        var mCom = concepto.match(/Com:\s*([\d.,]+)/i);
        var env = mEnv ? limpiarNumero(mEnv[1]) : monto;
        var comT = 0;
        if (mCom) {
          comT = limpiarNumero(mCom[1]);
        } else if (comision > 0) {
          comT = comision;
          if (monedaCuenta === "USD" && tasaUsdFila > 0) comT = comision / tasaUsdFila;
          else if (monedaCuenta === "USDT" && tasaUsdtFila > 0) comT = comision / tasaUsdtFila;
        }
        var debitoT = env + comT;
        efectivo = -debitoT;
        saldoCorriente -= debitoT;
        totalEgresos += debitoT;
        signo = "-";
      } else if (esDestino) {
        var mRec = concepto.match(/Recibido:\s*([\d.,]+)/i);
        var rec = mRec ? limpiarNumero(mRec[1]) : monto;
        efectivo = rec;
        saldoCorriente += rec;
        totalIngresos += rec;
        signo = "+";
      }
    } else if (esOrigen && tipoLegacy.indexOf("CIERRE") === -1) {
      var origTxtUp = (fila[idx["ORIGEN_TXT"]] || "").toString().trim().toUpperCase();
      if (origTxtUp === "CRUCE_DEUDA") continue;
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var comApl = comision;
      if (monedaCuenta === "USD" && tasaUsdFila > 0) comApl = comision / tasaUsdFila;
      else if (monedaCuenta === "USDT" && tasaUsdtFila > 0) comApl = comision / tasaUsdtFila;
      var debito = esNomina ? monto : (monto + comApl);
      efectivo = -debito;
      saldoCorriente -= debito;
      totalEgresos += debito;
      signo = "-";
    } else if (esDestino) {
      efectivo = monto;
      saldoCorriente += monto;
      totalIngresos += monto;
      signo = "+";
    } else {
      continue;
    }

    movimientos.push({
      idTx: idTx,
      fecha: fechaStr,
      tipo: tipoLegacy || tipoOp,
      concepto: concepto,
      monto: _r2(Math.abs(efectivo)),
      comision: comision,
      efectivo: _r2(efectivo),
      signo: signo,
      saldoCorriente: _r2(saldoCorriente)
    });
  }

  return {
    status: "SUCCESS",
    cuentaId: cuentaId,
    nombreCuenta: nombreCuenta,
    moneda: monedaCuenta,
    fechaDesde: fechaDesde,
    fechaHasta: fechaHasta,
    saldoInicial: _r2(saldoInicial),
    totalIngresos: _r2(totalIngresos),
    totalEgresos: _r2(totalEgresos),
    saldoFinal: _r2(saldoCorriente),
    movimientos: movimientos
  };
}

function obtenerEstadoFinanciero(payload) {
  if (!payload) payload = {};

  var fechaDesde = _normalizarFecha((payload.fechaDesde || "").toString().trim(), "America/Caracas");
  var fechaHasta = _normalizarFecha((payload.fechaHasta || "").toString().trim(), "America/Caracas");
  if (!fechaDesde || !fechaHasta) return { status: "ERROR", mensaje: "Faltan fechas" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldosHist = ss.getSheetByName("SALDOS_HISTORICOS");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || !sheetSaldosHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias" };
  }

  var tasaInicial = obtenerTasa(fechaDesde, "BCV");
  var tasaFinal = obtenerTasa(fechaHasta, "BCV");
  if (tasaInicial <= 0) tasaInicial = 1;
  if (tasaFinal <= 0) tasaFinal = 1;

  var cuentasMap = {};
  for (var idCat in catalogo.porId) {
    cuentasMap[idCat] = {
      id: idCat,
      nombre: catalogo.porId[idCat].nombre,
      saldoInicialBs: 0,
      ingresosBs: 0,
      egresosBs: 0,
      comisionesBs: 0
    };
  }

  var dataSH = sheetSaldosHist.getDataRange().getValues();
  for (var s = 1; s < dataSH.length; s++) {
    var idSH = (dataSH[s][0] || "").toString().trim().toUpperCase();
    if (cuentasMap[idSH]) {
      cuentasMap[idSH].saldoInicialBs = limpiarNumero(dataSH[s][3]);
    }
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "MONTO_NETO_BS") idx["MONTO_NETO"] = h;
    if (hh === "MONEDA") idx["MONEDA"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "CONCEPTO") idx["CONCEPTO"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
    if (hh === "TASA_USD") idx["TASA_USD"] = h;
    if (hh === "TASA_USDT") idx["TASA_USDT"] = h;
  }

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];

  var totalIngresosGlobalBs = 0;
  var totalEgresosGlobalBs = 0;
  var totalComisionesGlobalBs = 0;

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (!fechaStr || fechaStr < fechaDesde || fechaStr > fechaHasta) continue;

    var origTxt = (fila[idx["ORIGEN_TXT"]] || "").toString();
    var destTxt = (fila[idx["DESTINO_TXT"]] || "").toString();
    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", origTxt, catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", destTxt, catalogo);
    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var montoNeto = idx["MONTO_NETO"] !== undefined ? limpiarNumero(fila[idx["MONTO_NETO"]]) : 0;
    var monedaFila = idx["MONEDA"] !== undefined ? (fila[idx["MONEDA"]] || "BS").toString().toUpperCase().trim() : "BS";
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var concepto = idx["CONCEPTO"] !== undefined ? (fila[idx["CONCEPTO"]] || "").toString() : "";
    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().toUpperCase();
    if (tipoLegacy === "OBSERVACION") continue;

    var esTraspaso = tipoLegacy.indexOf("TRASPASO") === 0;
    var esCompraDivisa = tipoLegacy.indexOf("COMPRA_DIVISA") === 0;

    if (esCompraDivisa) {
      var cd = _extraerDatosCompraDivisa_({
        origen: origTxt, destino: destTxt, monto: monto, montoNeto: montoNeto, moneda: monedaFila,
        concepto: concepto,
        tasaUSD: idx["TASA_USD"] !== undefined ? limpiarNumero(fila[idx["TASA_USD"]]) : 0,
        tasaUSDT: idx["TASA_USDT"] !== undefined ? limpiarNumero(fila[idx["TASA_USDT"]]) : 0
      });
      // Mantiene las columnas en Bs para no mezclar unidades USDT/USD con Bs; no suma a totales globales
      if (ctaO && cuentasMap[ctaO] && cd.debitoOrigen > 0) {
        cuentasMap[ctaO].egresosBs += cd.debitoOrigen;
      }
      if (ctaD && cuentasMap[ctaD] && cd.debitoOrigen > 0) {
        cuentasMap[ctaD].ingresosBs += cd.debitoOrigen;
      }
      continue;
    }

    if (ctaO && cuentasMap[ctaO] && monto > 0 && tipoLegacy.indexOf("CIERRE") === -1 && origTxt.trim().toUpperCase() !== "CRUCE_DEUDA") {
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var salidaCuenta = esNomina ? monto : (monto + comision);
      cuentasMap[ctaO].egresosBs += salidaCuenta;
      cuentasMap[ctaO].comisionesBs += comision;
      if (!esTraspaso) {
        totalEgresosGlobalBs += salidaCuenta;
      }
      totalComisionesGlobalBs += comision;
    }

    if (ctaD && cuentasMap[ctaD] && monto > 0) {
      cuentasMap[ctaD].ingresosBs += monto;
      if (!esTraspaso) {
        totalIngresosGlobalBs += monto;
      }
    }
  }

  var resumenCuentas = [];
  var devaluacionGlobalUsd = 0;

  for (var idCta in cuentasMap) {
    var cta = cuentasMap[idCta];
    if (cta.ingresosBs === 0 && cta.egresosBs === 0 && cta.saldoInicialBs === 0) continue;

    var saldoFinalBs = cta.saldoInicialBs + cta.ingresosBs - cta.egresosBs;
    var saldoInicialUsd = cta.saldoInicialBs / tasaInicial;
    var flujoNetoBs = cta.ingresosBs - cta.egresosBs;
    var flujoNetoUsd = flujoNetoBs / tasaFinal;
    var saldoEsperadoUsd = saldoInicialUsd + flujoNetoUsd;
    var saldoFinalUsd = saldoFinalBs / tasaFinal;
    var devaluacionUsd = saldoFinalUsd - saldoEsperadoUsd;

    if (Math.abs(devaluacionUsd) < 0.01) devaluacionUsd = 0;
    devaluacionGlobalUsd += devaluacionUsd;

    resumenCuentas.push({
      id: cta.id,
      nombre: cta.nombre,
      saldoInicialBs: _r2(cta.saldoInicialBs),
      saldoInicialUsd: _r2(saldoInicialUsd),
      ingresosBs: _r2(cta.ingresosBs),
      egresosBs: _r2(cta.egresosBs),
      saldoFinalBs: _r2(saldoFinalBs),
      saldoFinalUsd: _r2(saldoFinalUsd),
      devaluacionUsd: _r2(devaluacionUsd)
    });
  }

  return {
    status: "SUCCESS",
    periodo: { desde: fechaDesde, hasta: fechaHasta },
    tasas: { inicial: tasaInicial, final: tasaFinal },
    resumenGlobal: {
      ingresosBs: _r2(totalIngresosGlobalBs),
      egresosBs: _r2(totalEgresosGlobalBs),
      comisionesBs: _r2(totalComisionesGlobalBs),
      devaluacionUsd: _r2(devaluacionGlobalUsd)
    },
    cuentas: resumenCuentas
  };
}

function obtenerResumenCierreDiario(payload) {
  if (!payload) payload = {};

  var fechaBusqueda = (payload.fecha || "").toString().trim();
  if (!fechaBusqueda) {
    fechaBusqueda = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  }

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias" };
  }

  var cuentasMap = {};
  for (var idCat in catalogo.porId) {
    cuentasMap[idCat] = {
      id: idCat,
      nombre: catalogo.porId[idCat].nombre,
      ingresos: 0,
      egresos: 0,
      movimientos: []
    };
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "CONCEPTO") idx["CONCEPTO"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
    if (hh === "TASA_USD") idx["TASA_USD"] = h;
    if (hh === "CATEGORIA") idx["CATEGORIA"] = h;
  }

  var tasaDia = obtenerTasa(fechaBusqueda, "BCV");
  if (tasaDia <= 0) tasaDia = 1;

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var totalVentasDia = 0;
  var totalEgresosDia = 0;

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (fechaStr !== fechaBusqueda) continue;

    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().toUpperCase();
    if (tipoLegacy === "OBSERVACION") continue;

    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", fila[idx["ORIGEN_TXT"]], catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", fila[idx["DESTINO_TXT"]], catalogo);
    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var concepto = (fila[idx["CONCEPTO"]] || "").toString();
    var categoriaFila = idx["CATEGORIA"] !== undefined ? (fila[idx["CATEGORIA"]] || "").toString().toUpperCase() : "";
    var tasaFila = limpiarNumero(fila[idx["TASA_USD"]] || 0);
    var tasaRef = tasaFila > 0 ? tasaFila : tasaDia;

    var esTraspaso = tipoLegacy.indexOf("TRASPASO") === 0 || tipoLegacy.indexOf("COMPRA_DIVISA") === 0;
    var esIngreso = !esTraspaso && (
      tipoLegacy.indexOf("CIERRE_POS") === 0 ||
      tipoLegacy.indexOf("CIERRE_PAGO_MOVIL") === 0 ||
      tipoLegacy.indexOf("INGRESO") === 0 ||
      categoriaFila === "VENTA" ||
      categoriaFila === "VENTAS"
    );
    var esEgreso = !esTraspaso && (
      tipoLegacy.indexOf("EGRESO") === 0 ||
      tipoLegacy.indexOf("GASTO") === 0 ||
      tipoLegacy.indexOf("NOMINA") !== -1 ||
      tipoLegacy.indexOf("LIQUIDACION") !== -1 ||
      tipoLegacy.indexOf("CARGO") === 0 ||
      tipoLegacy.indexOf("PRESTAMO") === 0
    );

    if (ctaD && cuentasMap[ctaD] && esIngreso && monto > 0) {
      cuentasMap[ctaD].ingresos += monto;
      totalVentasDia += monto;
      cuentasMap[ctaD].movimientos.push({
        idTx: idTx,
        tipo: "Ingreso",
        concepto: concepto,
        montoBs: _r2(monto),
        montoUsd: _r2(monto / tasaRef)
      });
    }

    if (ctaO && cuentasMap[ctaO] && esEgreso && monto > 0) {
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var salida = esNomina ? monto : (monto + comision);
      cuentasMap[ctaO].egresos += salida;
      totalEgresosDia += salida;
      cuentasMap[ctaO].movimientos.push({
        idTx: idTx,
        tipo: "Egreso",
        concepto: concepto,
        montoBs: _r2(salida),
        montoUsd: _r2(salida / tasaRef)
      });
    }
  }

  var resumenCuentas = [];
  for (var idCta in cuentasMap) {
    var cta = cuentasMap[idCta];
    if (cta.ingresos === 0 && cta.egresos === 0) continue;
    cta.ingresos = _r2(cta.ingresos);
    cta.egresos = _r2(cta.egresos);
    cta.saldoFinal = _r2(cta.ingresos - cta.egresos);
    resumenCuentas.push(cta);
  }

  return {
    status: "SUCCESS",
    fecha: fechaBusqueda,
    tasaBCV: tasaDia,
    totalVentasDia: _r2(totalVentasDia),
    totalEgresosDia: _r2(totalEgresosDia),
    cuentas: resumenCuentas
  };
}

function obtenerResumenDiarioPorCuenta(payload) {
  if (!payload) payload = {};
  var tz = "America/Caracas";
  var fechaBuscada = (payload.fecha || "").toString().trim().substring(0, 10);
  if (!fechaBuscada) {
    fechaBuscada = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  }

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetSaldos || !sheetHist) {
    return { status: "ERROR", mensaje: "Faltan pestañas SALDOS o HISTORIAL" };
  }

  var tasaBCV = _r2(obtenerTasa(fechaBuscada, "BCV"));
  var tasaUSDT = _r2(obtenerTasa(fechaBuscada, "USDT"));

  var cuentasMap = {};
  var ordenCuentas = [];
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var s = 0; s < dataS.length; s++) {
      var nombreCta = dataS[s][0] ? dataS[s][0].toString().trim() : "";
      if (!nombreCta) continue;
      var saldoHoy = _r2(limpiarNumero(dataS[s][1]));
      ordenCuentas.push(nombreCta);
      cuentasMap[nombreCta] = {
        cuenta: nombreCta,
        moneda: monedaDeCuenta(nombreCta),
        saldoActualHoy: saldoHoy,
        netoDesdeFecha: 0,
        saldoInicial: 0,
        ventasDia: 0,
        otrasEntradas: 0,
        salidas: 0,
        saldoFinal: 0,
        lotes: []
      };
    }
  }

  function buscarCtaEnMapa(nombre) {
    var clean = (nombre || "").toString().trim();
    if (!clean || clean.toUpperCase() === "CRUCE_DEUDA") return null;
    var keyBuscada = clean.toUpperCase().replace(/[_ ]/g, "");
    for (var k in cuentasMap) {
      if (k.toUpperCase().replace(/[_ ]/g, "") === keyBuscada) {
        return cuentasMap[k];
      }
    }
    return null;
  }

  var totalVentasBs = 0;
  var totalEntradasBs = 0;
  var totalSalidasBs = 0;

  var lastH = sheetHist.getLastRow();
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var i = 0; i < dataH.length; i++) {
      var row = dataH[i];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

      var fRow = _normalizarFecha(row[1], tz);
      if (!fRow || fRow < fechaBuscada) continue;

      var tipo = row[2] ? row[2].toString().toUpperCase().trim() : "";
      if (tipo === "OBSERVACION") continue;

      var origen = row[3] ? row[3].toString().trim() : "";
      var destino = row[4] ? row[4].toString().trim() : "";
      var monto = _r2(limpiarNumero(row[5]));
      var monedaRow = row[6] ? row[6].toString().toUpperCase().trim() : "BS";
      var montoNeto = _r2(limpiarNumero(row[7]));
      var comision = _r2(limpiarNumero(row[8]));
      var concepto = row[9] ? row[9].toString().trim() : "";
      var tasaRowUsd = _r2(limpiarNumero(row[10]));
      var tasaRowUsdt = _r2(limpiarNumero(row[11]));
      var categoria = row[12] ? row[12].toString().toUpperCase().trim() : "";

      var esDelDia = (fRow === fechaBuscada);
      var tasaRefUsd = tasaRowUsd > 0 ? tasaRowUsd : tasaBCV;
      var tasaRefUsdt = tasaRowUsdt > 0 ? tasaRowUsdt : tasaUSDT;

      if (tipo.indexOf("CIERRE") === 0 || (tipo.indexOf("INGRESO") === 0 && (categoria === "VENTA" || categoria === "VENTAS"))) {
        var ctaVenta = buscarCtaEnMapa(destino);
        if (ctaVenta && monto > 0) {
          ctaVenta.netoDesdeFecha = _r2(ctaVenta.netoDesdeFecha + monto);
          if (esDelDia) {
            ctaVenta.ventasDia = _r2(ctaVenta.ventasDia + monto);
            ctaVenta.lotes.push({ detalle: concepto || tipo, monto: monto });
          }
        }
        if (esDelDia && monto > 0) {
          var eqBsV = (monedaRow === "USD") ? _r2(monto * tasaRefUsd) :
                      (monedaRow === "USDT") ? _r2(monto * tasaRefUsdt) : monto;
          totalVentasBs = _r2(totalVentasBs + eqBsV);
        }
      } else if (tipo.indexOf("COMPRA_DIVISA") === 0) {
        var ctaOrigCD = buscarCtaEnMapa(origen);
        var ctaDestCD = buscarCtaEnMapa(destino);
        var cd = _extraerDatosCompraDivisa_({
          origen: origen, destino: destino, monto: monto, moneda: monedaRow,
          montoNeto: montoNeto, concepto: concepto, tasa: tasaRefUsd, tasaUSD: tasaRefUsd, tasaUSDT: tasaRefUsdt
        });

        if (ctaOrigCD && cd.debitoOrigen > 0) {
          ctaOrigCD.netoDesdeFecha = _r2(ctaOrigCD.netoDesdeFecha - cd.debitoOrigen);
          if (esDelDia) ctaOrigCD.salidas = _r2(ctaOrigCD.salidas + cd.debitoOrigen);
        }
        if (ctaDestCD && cd.montoDivisa > 0) {
          ctaDestCD.netoDesdeFecha = _r2(ctaDestCD.netoDesdeFecha + cd.montoDivisa);
          if (esDelDia) ctaDestCD.otrasEntradas = _r2(ctaDestCD.otrasEntradas + cd.montoDivisa);
        }
      } else if (tipo.indexOf("TRASPASO") === 0) {
        var ctaOrigT = buscarCtaEnMapa(origen);
        var ctaDestT = buscarCtaEnMapa(destino);
        var matchE = concepto.match(/Enviado:\s*([\d.,]+)/i);
        var matchR = concepto.match(/Recibido:\s*([\d.,]+)/i);
        var matchC = concepto.match(/Com:\s*([\d.,]+)/i);

        var enviado = matchE ? _r2(limpiarNumero(matchE[1])) : monto;
        var recibido = matchR ? _r2(limpiarNumero(matchR[1])) : (montoNeto > 0 ? montoNeto : monto);
        var comT = 0;
        if (matchC) {
          comT = _r2(limpiarNumero(matchC[1]));
        } else if (comision > 0 && ctaOrigT) {
          comT = comision;
          if (ctaOrigT.moneda === "USD" && tasaRefUsd > 0) comT = _r2(comision / tasaRefUsd);
          else if (ctaOrigT.moneda === "USDT" && tasaRefUsdt > 0) comT = _r2(comision / tasaRefUsdt);
        }
        var salidaT = _r2(enviado + comT);

        if (ctaOrigT && salidaT > 0) {
          ctaOrigT.netoDesdeFecha = _r2(ctaOrigT.netoDesdeFecha - salidaT);
          if (esDelDia) ctaOrigT.salidas = _r2(ctaOrigT.salidas + salidaT);
        }
        if (ctaDestT && recibido > 0) {
          ctaDestT.netoDesdeFecha = _r2(ctaDestT.netoDesdeFecha + recibido);
          if (esDelDia) ctaDestT.otrasEntradas = _r2(ctaDestT.otrasEntradas + recibido);
        }
      } else if (tipo.indexOf("INGRESO") === 0 || tipo.indexOf("SOBRANTE") === 0) {
        var ctaDestI = buscarCtaEnMapa(destino);
        if (ctaDestI && monto > 0) {
          ctaDestI.netoDesdeFecha = _r2(ctaDestI.netoDesdeFecha + monto);
          if (esDelDia) ctaDestI.otrasEntradas = _r2(ctaDestI.otrasEntradas + monto);
        }
        if (esDelDia && monto > 0) {
          var eqBsI = (monedaRow === "USD") ? _r2(monto * tasaRefUsd) :
                      (monedaRow === "USDT") ? _r2(monto * tasaRefUsdt) : monto;
          totalEntradasBs = _r2(totalEntradasBs + eqBsI);
        }
      } else if (
        tipo.indexOf("GASTO") === 0 || tipo.indexOf("EGRESO") === 0 ||
        tipo.indexOf("CARGO") === 0 || tipo.indexOf("FALTANTE") === 0 ||
        tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 ||
        tipo.indexOf("PRESTAMO") === 0
      ) {
        var esNominaE = (tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0);
        var ctaOrigE = buscarCtaEnMapa(origen);
        if (ctaOrigE && monto > 0) {
          var comApl = 0;
          if (!esNominaE && comision > 0) {
            comApl = comision;
            if (ctaOrigE.moneda === "USD" && tasaRefUsd > 0) comApl = _r2(comision / tasaRefUsd);
            else if (ctaOrigE.moneda === "USDT" && tasaRefUsdt > 0) comApl = _r2(comision / tasaRefUsdt);
          }
          var salidaE = _r2(monto + comApl);

          ctaOrigE.netoDesdeFecha = _r2(ctaOrigE.netoDesdeFecha - salidaE);
          if (esDelDia) ctaOrigE.salidas = _r2(ctaOrigE.salidas + salidaE);
        }
        if (esDelDia && monto > 0) {
          var eqBsE = (monedaRow === "USD") ? _r2(monto * tasaRefUsd) :
                      (monedaRow === "USDT") ? _r2(monto * tasaRefUsdt) : monto;
          totalSalidasBs = _r2(totalSalidasBs + eqBsE + (esNominaE ? 0 : comision));
        }
      }
    }
  }

  var resumenCuentas = [];
  for (var c = 0; c < ordenCuentas.length; c++) {
    var item = cuentasMap[ordenCuentas[c]];
    item.saldoInicial = _r2(item.saldoActualHoy - item.netoDesdeFecha);
    item.saldoFinal = _r2(item.saldoInicial + item.ventasDia + item.otrasEntradas - item.salidas);

    resumenCuentas.push({
      cuenta: item.cuenta,
      moneda: item.moneda,
      saldoInicial: item.saldoInicial,
      ventasDia: item.ventasDia,
      otrasEntradas: item.otrasEntradas,
      salidas: item.salidas,
      saldoFinal: item.saldoFinal,
      lotes: item.lotes
    });
  }

  var totalVentasUsd = (tasaBCV > 0) ? _r2(totalVentasBs / tasaBCV) : 0;

  return {
    status: "SUCCESS",
    fecha: fechaBuscada,
    tasaBCV: tasaBCV,
    tasaUSDT: tasaUSDT,
    totalVentasBs: totalVentasBs,
    totalVentasUsd: totalVentasUsd,
    totalEntradasBs: totalEntradasBs,
    totalSalidasBs: totalSalidasBs,
    cuentas: resumenCuentas
  };
}

function anularOperacion(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var idTx = (payload.idTx || "").toString().trim().toUpperCase();
  if (idTx === "") return { status: "ERROR", mensaje: "Falta el ID de la transacción a anular." };

  var lastRow = sheetHistorial.getLastRow();
  if (lastRow < 2) return { status: "ERROR", mensaje: "No hay movimientos en el historial." };

  var data = sheetHistorial.getRange(2, 1, lastRow - 1, 19).getValues();
  var filaIndex = -1;
  var mov = null;

  for (var i = 0; i < data.length; i++) {
    var idFila = (data[i][0] || "").toString().trim().toUpperCase();
    if (idFila === idTx) {
      filaIndex = i + 2;
      var row = data[i];
      mov = {
        tipo: row[2] ? row[2].toString().toUpperCase() : "",
        origen: row[3] ? row[3].toString().trim() : "",
        destino: row[4] ? row[4].toString().trim() : "",
        monto: _r2(limpiarNumero(row[5])),
        moneda: row[6] ? row[6].toString().toUpperCase().trim() : "BS",
        montoNeto: _r2(limpiarNumero(row[7])),
        comision: _r2(limpiarNumero(row[8])),
        concepto: row[9] ? row[9].toString() : "",
        tasaUSD: _r2(limpiarNumero(row[10])),
        tasaUSDT: _r2(limpiarNumero(row[11]))
      };
      break;
    }
  }

  if (filaIndex === -1 || !mov) {
    return { status: "ERROR", mensaje: "No se encontró la transacción con ID: " + idTx };
  }

  if (mov.concepto.indexOf("[ANULADA]") !== -1) {
    return { status: "ERROR", mensaje: "Esta transacción ya fue anulada previamente." };
  }

  if (mov.tipo.indexOf("LIQUIDACION") === 0 || idTx.indexOf("TX-LIQ-") === 0) {
    return {
      status: "ERROR",
      mensaje: "Las liquidaciones no se pueden anular con anularOperacion porque dejarían NOMINA_PERSONAL (INACTIVO/deuda) y RECIBOS_DETALLE desincronizados. Usa una reversión específica de liquidación."
    };
  }

  var deltas = _obtenerCuentasDeMovimiento(mov);
  if (deltas.length === 0) {
    return { status: "ERROR", mensaje: "No se pudo determinar el impacto en saldos." };
  }

  for (var d = 0; d < deltas.length; d++) {
    var cuenta = deltas[d].cuenta;
    var deltaInverso = -deltas[d].delta;
    try {
      actualizarSaldoEnHojaSaldos(sheetSaldos, cuenta, deltaInverso, true);
    } catch (e) {
      return { status: "ERROR", mensaje: "Error al revertir saldo en " + cuenta + ": " + e.toString() };
    }
  }

  var nuevoConcepto = "[ANULADA] " + mov.concepto;
  sheetHistorial.getRange(filaIndex, 10).setValue(nuevoConcepto);

  return {
    status: "SUCCESS",
    exito: true,
    mensaje: "Operación anulada. Saldos revertidos."
  };
}

// ============================================================================
// 14. NÓMINA — COLA Y VERIFICACIÓN (NUEVO V244)
// ============================================================================

function _calcularPeriodoSemanaActual() {
  var hoy = new Date();
  var d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  var diaJS = d.getDay();
  var diaISO = diaJS === 0 ? 7 : diaJS;
  var jueves = new Date(d);
  jueves.setDate(d.getDate() + (4 - diaISO));
  var primeroEnero = new Date(jueves.getFullYear(), 0, 1);
  var diffDias = Math.floor((jueves - primeroEnero) / 86400000);
  var numSemana = Math.floor(diffDias / 7) + 1;
  var y = jueves.getFullYear();
  var s = (numSemana < 10 ? "0" : "") + numSemana;
  return y + "-W" + s;
}

function obtenerColaNomina(payload) {
  payload = payload || {};
  var periodo = (payload.periodoSemana || "").toString().trim();
  if (periodo === "") periodo = _calcularPeriodoSemanaActual();

  var ss = obtenerSpreadsheet();
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL")
    || ss.getSheetByName("TRABAJADORES")
    || ss.getSheetByName("PERSONAL");
  if (!sheetTrab) {
    return { status: "ERROR", mensaje: "No existe NOMINA_PERSONAL", trabajadores: [] };
  }

  var lastT = sheetTrab.getLastRow();
  if (lastT < 2) {
    return { status: "SUCCESS", periodoSemana: periodo, trabajadores: [], total: 0, pagados: 0 };
  }

  var dataT = sheetTrab.getRange(2, 1, lastT - 1, 13).getValues();

  var pagosPorCedula = {};
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (sheetHist) {
    var lastH = sheetHist.getLastRow();
    if (lastH >= 2) {
      var inicio = Math.max(2, lastH - 500);
      var dataH = sheetHist.getRange(inicio, 1, lastH - inicio + 1, 16).getValues();
      var prefijo = "IDEMP:NOM-" + periodo + "-";
      for (var h = 0; h < dataH.length; h++) {
        var conceptoH = dataH[h][9] ? dataH[h][9].toString() : "";
        var idx = conceptoH.indexOf(prefijo);
        if (idx === -1) continue;
        var despues = conceptoH.substring(idx + prefijo.length);
        var m = despues.match(/^(\d+)/);
        var cedPago = m ? m[1] : "";
        if (!cedPago) continue;
        pagosPorCedula[cedPago] = {
          fechaPago: _normalizarFecha(dataH[h][1], "America/Caracas"),
          idTxPago: dataH[h][0] ? dataH[h][0].toString() : ""
        };
      }
    }
  }

  var trabajadores = [];
  for (var i = 0; i < dataT.length; i++) {
    var row = dataT[i];
    var cedula = (row[2] || row[0] || "").toString().trim();
    if (cedula === "") continue;

    var estado = (row[8] || "").toString().trim().toUpperCase();
    var esActivo = !(estado === "INACTIVO" || estado === "FINALIZADO" || estado === "EGRESADO");
    if (!esActivo) continue;

    var cedClean = cedula.replace(/[^0-9]/g, "");
    var pagoInfo = pagosPorCedula[cedClean];

    var fechaIng = "";
    if (row[4]) {
      try { fechaIng = Utilities.formatDate(new Date(row[4]), "America/Caracas", "yyyy-MM-dd"); }
      catch (e) { fechaIng = row[4].toString().substring(0, 10); }
    }

    trabajadores.push({
      cedula: cedula,
      nombre: (row[1] || "").toString().trim(),
      cargo: (row[3] || "").toString().trim(),
      fechaIngreso: fechaIng,
        sueldoBase: limpiarNumero(row[5]),
        ayudaFamiliar: limpiarNumero(row[6]),
        frecuencia: (row[7] || "").toString().trim(),
        estado: estado,
        deudaPendiente: limpiarNumero(row[9] || 0),
        bonoAlimenticio: limpiarNumero(row[10] || 0),
        yaPagado: pagoInfo ? true : false,
        fechaPago: pagoInfo ? pagoInfo.fechaPago : "",
        idTxPago: pagoInfo ? pagoInfo.idTxPago : "",
        remanentePrestacionesUsd: obtenerRemanentePrestaciones_(cedula)
      });
  }

  return {
    status: "SUCCESS",
    periodoSemana: periodo,
    trabajadores: trabajadores,
    total: trabajadores.length,
    pagados: trabajadores.filter(function(t) { return t.yaPagado; }).length
  };
}

function verificarPagoPeriodoTrabajador(payload) {
  payload = payload || {};
  var cedula = (payload.cedula || "").toString().replace(/[^0-9]/g, "");
  var periodo = (payload.periodoSemana || "").toString().trim();

  if (cedula === "") {
    return { status: "ERROR", mensaje: "Cédula requerida", yaPagado: false };
  }
  if (periodo === "") {
    return { status: "ERROR", mensaje: "Periodo requerido", yaPagado: false };
  }

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) {
    return { status: "ERROR", mensaje: "No existe HISTORIAL", yaPagado: false };
  }

  var lastH = sheetHist.getLastRow();
  if (lastH < 2) {
    return { status: "SUCCESS", yaPagado: false, fechaPago: "", idTxPago: "", periodo: periodo };
  }

  var inicio = Math.max(2, lastH - 500);
  var dataH = sheetHist.getRange(inicio, 1, lastH - inicio + 1, 16).getValues();
  var sufijoKey = "IDEMP:NOM-" + periodo + "-" + cedula;

  for (var h = 0; h < dataH.length; h++) {
    var conceptoH = dataH[h][9] ? dataH[h][9].toString() : "";
    if (conceptoH.indexOf(sufijoKey) !== -1) {
      return {
        status: "SUCCESS",
        yaPagado: true,
        fechaPago: _normalizarFecha(dataH[h][1], "America/Caracas"),
        idTxPago: dataH[h][0] ? dataH[h][0].toString() : "",
        periodo: periodo
      };
    }
  }

  return { status: "SUCCESS", yaPagado: false, fechaPago: "", idTxPago: "", periodo: periodo };
}

// ============================================================================
// SECCION 15: LIQUIDACIONES LOTTT, CORTES Y RECIBOS (V246)
// ============================================================================

function _num15_(val) {
  if (typeof limpiarNumero === "function") return limpiarNumero(val);
  return parseNumeroGas_(val);
}

function _r2_15_(val) {
  if (typeof _r2 === "function") return _r2(val);
  return redondear2_(val);
}

function _esMontoActivo_(val) {
  return Math.abs(_num15_(val)) >= 0.005;
}

function parseNumeroGas_(val) {
  if (typeof val === "number") return isFinite(val) ? val : 0;
  if (val === null || val === undefined) return 0;
  var s = String(val).trim();
  if (!s) return 0;
  s = s.replace(/[^0-9.,-]/g, "");
  if (!s || s === "-" || s === "." || s === ",") return 0;
  if (s.indexOf(",") !== -1 && s.indexOf(".") !== -1) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
  } else if (s.indexOf(",") !== -1) {
    s = s.replace(",", ".");
  }
  var n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

function redondear2_(n) {
  return Math.round((parseNumeroGas_(n) + Number.EPSILON) * 100) / 100;
}

function parseFechaLiquidacion_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return new Date(val.getFullYear(), val.getMonth(), val.getDate());
  }
  var s = String(val || "").trim();
  if (!s) return null;
  var mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) return new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]));
  var mLat = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mLat) return new Date(Number(mLat[3]), Number(mLat[2]) - 1, Number(mLat[1]));
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatearFechaISO_(fecha) {
  var d = parseFechaLiquidacion_(fecha) || new Date();
  return Utilities.formatDate(d, "America/Caracas", "yyyy-MM-dd");
}

function calcularAntiguedadComercial_(fIngreso, fEgreso) {
  var d1 = Math.min(fIngreso.getDate(), 30);
  var m1 = fIngreso.getMonth() + 1;
  var y1 = fIngreso.getFullYear();

  var d2 = Math.min(fEgreso.getDate(), 30);
  var m2 = fEgreso.getMonth() + 1;
  var y2 = fEgreso.getFullYear();

  var diasComerciales = (y2 - y1) * 360 + (m2 - m1) * 30 + (d2 - d1);
  if (diasComerciales < 0) diasComerciales = 0;

  var anios = Math.floor(diasComerciales / 360);
  var resto = diasComerciales % 360;
  var meses = Math.floor(resto / 30);
  var dias = resto % 30;
  var mesesTotales = anios * 12 + meses + (dias / 30);

  return {
    anios: anios,
    meses: meses,
    dias: dias,
    diasComerciales: diasComerciales,
    mesesTotales: redondear2_(mesesTotales)
  };
}

function calcularDiasAdicionalesArt142b_(anios) {
  if (anios < 1) return 0;
  var base = anios * 2;
  var extra = Math.max(0, anios - 1);
  return Math.min(30, base + extra);
}

function obtenerTasaLiquidacionInfo_(payload, fechaRefISO) {
  var p = payload || {};
  var manual = parseNumeroGas_(p.tasa);
  if (manual > 0) {
    return {
      tasa: manual,
      fuente: (p.fuenteTasa || "MANUAL").toString().trim().toUpperCase()
    };
  }

  var fuenteSolicitada = (p.fuenteTasa || "BCV").toString().trim().toUpperCase();
  if (fuenteSolicitada === "PARALELO") fuenteSolicitada = "USD_PARALELO";
  if (fuenteSolicitada !== "USD_PARALELO" && fuenteSolicitada !== "USDT" && fuenteSolicitada !== "BCV") {
    fuenteSolicitada = "BCV";
  }

  var fecha = fechaRefISO || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var tasa = parseNumeroGas_(obtenerTasa(fecha, fuenteSolicitada));
  if (tasa > 1) {
    return { tasa: tasa, fuente: fuenteSolicitada };
  }

  if (fuenteSolicitada !== "BCV") {
    var tasaBcv = parseNumeroGas_(obtenerTasa(fecha, "BCV"));
    if (tasaBcv > 1) return { tasa: tasaBcv, fuente: "BCV" };
  }
  return { tasa: 0, fuente: "SIN_TASA" };
}

function buscarFilaTrabajador_(sheet, payload) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var data = sheet.getRange(2, 1, lastRow - 1, Math.max(14, sheet.getLastColumn())).getValues();
  var idBuscado = String((payload && (payload.idTrabajador || payload.id)) || "").trim().toUpperCase();
  var cedBuscada = String((payload && (payload.cedula || payload.documento)) || "").replace(/[^0-9]/g, "");
  var nomBuscado = String((payload && payload.nombre) || "").trim().toUpperCase();

  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    var idR = String(r[0] || "").trim().toUpperCase();
    var cedR = String(r[2] || "").replace(/[^0-9]/g, "");
    var nomR = String(r[1] || "").trim().toUpperCase();
    if ((idBuscado && idR === idBuscado) || (cedBuscada && cedR === cedBuscada) || (nomBuscado && nomR === nomBuscado)) {
      return { fila: i + 2, row: r };
    }
  }
  return null;
}

function _construirResumen80mm_(rec, tipoHoja) {
  var r = rec || {};
  var des = r.desglose || {};
  var tot = r.totales || {};
  var tipoRef = tipoHoja || r.tipoHoja || r.tipo || "";
  var esCorte = String(tipoRef).toUpperCase().indexOf("CORTE") !== -1;

  var asignaciones = [];
  var detSemana = _num15_(r.detSemana !== undefined ? r.detSemana : des.montoSemanaUsd);
  var detPrest = _num15_(r.detPrestaciones !== undefined ? r.detPrestaciones : des.montoPrestacionesUsd);
  var detVac = _num15_(r.detVacaciones !== undefined ? r.detVacaciones : des.montoVacacionesUsd);
  var detUtil = _num15_(r.detUtilidades !== undefined ? r.detUtilidades : des.montoUtilidadesUsd);
  var detAyuda = _num15_(r.detAyudaFamiliar);
  var detBono = _num15_(r.detBonoAlimenticio);

  if (_esMontoActivo_(detSemana)) asignaciones.push({ label: "Semana / Salario", montoUsd: _r2_15_(detSemana) });
  if (_esMontoActivo_(detAyuda)) asignaciones.push({ label: "Ayuda familiar", montoUsd: _r2_15_(detAyuda) });
  if (_esMontoActivo_(detBono)) asignaciones.push({ label: "Bono alimenticio", montoUsd: _r2_15_(detBono) });
  if (_esMontoActivo_(detPrest)) asignaciones.push({ label: "Prestaciones (saldo)", montoUsd: _r2_15_(detPrest) });
  if (_esMontoActivo_(detVac)) asignaciones.push({ label: "Vacaciones + Bono", montoUsd: _r2_15_(detVac) });
  if (_esMontoActivo_(detUtil)) asignaciones.push({ label: "Utilidades", montoUsd: _r2_15_(detUtil) });

  var adicionales = [];
  if (Array.isArray(r.adicionales)) {
    for (var i = 0; i < r.adicionales.length; i++) {
      var item = r.adicionales[i] || {};
      var m = _num15_(item.monto);
      if (_esMontoActivo_(m)) {
        adicionales.push({ label: String(item.categoria || item.concepto || "Adicional"), montoUsd: _r2_15_(m) });
      }
    }
  }

  var deducciones = [];
  var descDeuda = _num15_(r.deudaDescontadaUsd !== undefined ? r.deudaDescontadaUsd : (r.descuentoDeuda !== undefined ? r.descuentoDeuda : tot.deudaDescontadaUsd));
  var descFaltas = _num15_(r.descuentoFaltas);
  var retPrest = _num15_(r.retenidoPrestacionesUsd);

  if (_esMontoActivo_(descDeuda)) deducciones.push({ label: "Desc. prestamo", montoUsd: _r2_15_(descDeuda) });
  if (_esMontoActivo_(descFaltas)) deducciones.push({ label: "Desc. faltas", montoUsd: _r2_15_(descFaltas) });
  if (_esMontoActivo_(retPrest)) deducciones.push({ label: "Ret. a cuenta Prest.", montoUsd: _r2_15_(retPrest) });

  var deudaAnt = _num15_(r.deudaAnterior);
  var deudaNuevo = _num15_(r.nuevoSaldoDeuda !== undefined ? r.nuevoSaldoDeuda : tot.saldoDeudaPendienteUsd);
  var mostrarDeuda = _esMontoActivo_(deudaAnt) || _esMontoActivo_(descDeuda) || _esMontoActivo_(deudaNuevo);

  return {
    anchoMm: 80,
    esCorte: esCorte,
    folio: String(r.idTx || ""),
    fecha: String(r.fecha || ""),
    fechaIngreso: String(r.fechaIngreso || ""),
    fechaCorte: String(r.fechaEgreso || r.fechaCorte || ""),
    periodoCubierto: String(r.periodoCubierto || ""),
    asignaciones: asignaciones,
    adicionales: adicionales,
    deducciones: deducciones,
    mostrarDeuda: mostrarDeuda,
    deudaAnteriorUsd: _r2_15_(deudaAnt),
    deudaDescontadaUsd: _r2_15_(descDeuda),
    nuevoSaldoDeudaUsd: _r2_15_(deudaNuevo),
    totalBrutoUsd: _r2_15_(r.totalBrutoUsd !== undefined ? r.totalBrutoUsd : (r.montoBrutoUSD !== undefined ? r.montoBrutoUSD : tot.totalBrutoUsd)),
    totalNetoUsd: _r2_15_(r.totalNetoUsd !== undefined ? r.totalNetoUsd : (r.montoUSD !== undefined ? r.montoUSD : tot.totalNetoUsd)),
    totalNetoBs: _r2_15_(r.totalNetoBs !== undefined ? r.totalNetoBs : (r.montoBs !== undefined ? r.montoBs : tot.totalNetoBs)),
    tasa: _num15_(r.tasa),
    cuenta: String(r.cuenta || ""),
    notaLegal: "Recibo valido unicamente por los conceptos y periodo/corte detallados, sin renuncia a derechos irrenunciables LOTTT."
  };
}

function _formatearTextoRecibo_(rec, tipoHoja) {
  var r = rec || {};
  var res = _construirResumen80mm_(r, tipoHoja);
  var lineas = [];
  lineas.push(res.esCorte ? "CORTE INFORMATIVO (80MM)" : "RECIBO DE PAGO / LIQUIDACION (80MM)");
  if (res.folio) lineas.push("Folio: " + res.folio);
  if (res.fecha) lineas.push("Fecha: " + res.fecha);
  if (r.nombre) lineas.push("Trabajador: " + r.nombre + (r.cedula ? " (V-" + String(r.cedula).replace(/^V-?/i, "") + ")" : ""));
  if (res.fechaIngreso) lineas.push("F. Ingreso: " + res.fechaIngreso);
  if (res.fechaCorte) lineas.push("F. Corte: " + res.fechaCorte);
  if (res.periodoCubierto) lineas.push("Periodo: " + res.periodoCubierto);
  if (r.antiguedad && typeof r.antiguedad === "object") {
    lineas.push("Antiguedad: " + r.antiguedad.anios + "a " + r.antiguedad.meses + "m " + r.antiguedad.dias + "d");
  } else if (r.antiguedad) {
    lineas.push("Antiguedad: " + r.antiguedad);
  }
  if (res.tasa > 0) lineas.push("Tasa: Bs " + res.tasa.toFixed(2));

  if (res.asignaciones.length > 0) {
    lineas.push("--- ASIGNACIONES ---");
    for (var i = 0; i < res.asignaciones.length; i++) {
      lineas.push(res.asignaciones[i].label + ": $" + res.asignaciones[i].montoUsd.toFixed(2));
    }
  }
  if (res.adicionales.length > 0) {
    lineas.push("--- ADICIONALES ---");
    for (var j = 0; j < res.adicionales.length; j++) {
      lineas.push(res.adicionales[j].label + ": $" + res.adicionales[j].montoUsd.toFixed(2));
    }
  }
  if (res.deducciones.length > 0) {
    lineas.push("--- DEDUCCIONES ---");
    for (var k = 0; k < res.deducciones.length; k++) {
      lineas.push(res.deducciones[k].label + ": -$" + res.deducciones[k].montoUsd.toFixed(2));
    }
  }

  lineas.push("Bruto USD: $" + res.totalBrutoUsd.toFixed(2));
  lineas.push("Neto USD: $" + res.totalNetoUsd.toFixed(2));
  lineas.push("Neto Bs: " + res.totalNetoBs.toFixed(2));
  if (res.mostrarDeuda) {
    lineas.push("Deuda ant/desc/saldo: $" + res.deudaAnteriorUsd.toFixed(2) + " / -$" + res.deudaDescontadaUsd.toFixed(2) + " / $" + res.nuevoSaldoDeudaUsd.toFixed(2));
  }
  if (res.cuenta && !res.esCorte) lineas.push("Forma/Cuenta: " + res.cuenta);
  lineas.push(res.notaLegal);
  return lineas.join("\n");
}

function calcularLiquidacionTrabajador(payload) {
  var p = payload || {};
  var ss = obtenerSpreadsheet();
  var hojaNomina = ss.getSheetByName("NOMINA_PERSONAL");
  if (!hojaNomina) return { status: "ERROR", mensaje: "Falta la pestana NOMINA_PERSONAL" };

  var match = buscarFilaTrabajador_(hojaNomina, p);
  if (!match) return { status: "ERROR", mensaje: "Trabajador no encontrado" };

  var r = match.row;
  var fechaIngreso = parseFechaLiquidacion_(p.fechaIngreso || r[4]);
  var fechaEgreso = parseFechaLiquidacion_(
    p.fechaEgreso ||
    p.fechaCorteReferencia ||
    p.fechaCorte ||
    new Date()
  );
  var opUpper = String(p.tipoOperacion || p.modo || p.criterio || "").toUpperCase();
  var esAnticipoOp = opUpper.indexOf("ANTICIPO") !== -1;
  var esFiniquito = opUpper.indexOf("LIQUID") !== -1 || opUpper.indexOf("FINIQUITO") !== -1;

  if (!fechaIngreso || (!esAnticipoOp && !fechaEgreso)) {
    return { status: "ERROR", mensaje: "Fechas de ingreso o egreso inválidas" };
  }

  var antiguedad = calcularAntiguedadComercial_(fechaIngreso, fechaEgreso);
  var sueldoBaseSemanal = p.sueldoBaseSemanalUsd !== undefined
    ? parseNumeroGas_(p.sueldoBaseSemanalUsd)
    : parseNumeroGas_(r[5]);
  var ayudaFamiliarSemanal = p.ayudaFamiliarSemanalUsd !== undefined
    ? parseNumeroGas_(p.ayudaFamiliarSemanalUsd)
    : parseNumeroGas_(r[6]);
  var bonoAlimenticioSemanal = p.bonoAlimenticioSemanalUsd !== undefined
    ? parseNumeroGas_(p.bonoAlimenticioSemanalUsd)
    : parseNumeroGas_(r[10]);

  var sueldoMensualUsd = p.sueldoMensualUsd !== undefined && parseNumeroGas_(p.sueldoMensualUsd) > 0
    ? parseNumeroGas_(p.sueldoMensualUsd)
    : (sueldoBaseSemanal > 0 ? sueldoBaseSemanal * 4 : 0);

  var salarioDiario = sueldoMensualUsd / 30.0;
  var diasVacAnual = p.diasVacacionesAnual !== undefined ? parseNumeroGas_(p.diasVacacionesAnual) : 15;
  var diasBonoVacAnual = p.diasBonoVacacionalAnual !== undefined ? parseNumeroGas_(p.diasBonoVacacionalAnual) : 15;
  var diasUtilAnual = p.diasUtilidadesAnual !== undefined ? parseNumeroGas_(p.diasUtilidadesAnual) : 30;

  var alicuotaBonoVac = (salarioDiario * diasBonoVacAnual) / 360.0;
  var alicuotaUtil = (salarioDiario * diasUtilAnual) / 360.0;
  var salarioIntegral = salarioDiario + alicuotaBonoVac + alicuotaUtil;

  var metodoPrest = String(p.metodoPrestaciones || "mensual_5").trim().toLowerCase();
  var diasPrest = 0;
  if (metodoPrest === "trim_vencido") {
    diasPrest = (antiguedad.anios * 4 + Math.floor(antiguedad.meses / 3)) * 15;
  } else {
    diasPrest = antiguedad.meses * 5;
  }
  var montoPrest = diasPrest * salarioIntegral;

  var mesesFraccion = p.prorratearDiasFraccionados
    ? (antiguedad.meses + antiguedad.dias / 30.0)
    : antiguedad.meses;
  var diasVac = mesesFraccion * ((diasVacAnual + diasBonoVacAnual) / 12.0);
  var diasUtil = mesesFraccion * (diasUtilAnual / 12.0);
  var montoVac = diasVac * salarioDiario;
  var montoUtil = diasUtil * salarioDiario;

  var diasSemana = p.diasSemana !== undefined ? parseNumeroGas_(p.diasSemana) : 0;
  var montoSemanaBase = p.montoSemanaUsd !== undefined && parseNumeroGas_(p.montoSemanaUsd) > 0
    ? parseNumeroGas_(p.montoSemanaUsd)
    : (sueldoBaseSemanal + ayudaFamiliarSemanal + bonoAlimenticioSemanal);
  var montoSemana = diasSemana > 0 ? (diasSemana * (montoSemanaBase / 7.0)) : 0;

  var adicionalesUsd = p.adicionalesUsd !== undefined ? Math.max(0, parseNumeroGas_(p.adicionalesUsd)) : 0;
  var descuentosFaltasUsd = p.descuentoFaltasUsd !== undefined ? Math.max(0, parseNumeroGas_(p.descuentoFaltasUsd)) : 0;

  var cedulaStr = String(r[2] || "").trim();
  var abonosPreviosPrestUsd = obtenerRemanentePrestaciones_(cedulaStr);
  var montoPrestPendiente = Math.max(0, montoPrest - abonosPreviosPrestUsd);

  var totalBrutoExacto = montoPrestPendiente + montoVac + montoUtil + montoSemana + adicionalesUsd;
  var deudaActualUsd = parseNumeroGas_(r[9]);
  var descSolicitado = p.descuentoDeudaUsd !== undefined
    ? Math.max(0, parseNumeroGas_(p.descuentoDeudaUsd))
    : deudaActualUsd;
  var baseParaDeuda = Math.max(0, totalBrutoExacto - descuentosFaltasUsd);
  var deudaDescontadaUsd = Math.min(descSolicitado, baseParaDeuda);
  var totalNetoExacto = Math.max(0, totalBrutoExacto - descuentosFaltasUsd - deudaDescontadaUsd);

  var fechaEgresoISO = formatearFechaISO_(fechaEgreso);
  var tasaInfo = obtenerTasaLiquidacionInfo_(p, fechaEgresoISO);
  var tasa = tasaInfo.tasa;

  var totalBrutoBs = tasa > 0 ? redondear2_(totalBrutoExacto * tasa) : 0;
  var totalNetoBs = tasa > 0 ? redondear2_(totalNetoExacto * tasa) : 0;

  var resultado = {
    status: "SUCCESS",
    trabajador: {
      fila: match.fila,
      idTrabajador: String(r[0] || "").trim(),
      nombre: String(r[1] || "").trim(),
      cedula: cedulaStr,
      estado: String(r[8] || "").trim().toUpperCase(),
      fechaIngreso: formatearFechaISO_(fechaIngreso),
      fechaEgreso: fechaEgresoISO,
      deudaActualUsd: redondear2_(deudaActualUsd)
    },
    antiguedad: antiguedad,
    parametros: {
      tasa: tasa,
      fuenteTasa: tasaInfo.fuente,
      metodoPrestaciones: metodoPrest,
      modoFiniquito: esFiniquito
    },
    desglose: {
      salarioDiario: redondear2_(salarioDiario),
      salarioIntegral: redondear2_(salarioIntegral),
      diasPrestaciones: redondear2_(diasPrest),
      montoPrestacionesBrutoUsd: redondear2_(montoPrest),
      abonosPreviosPrestacionesUsd: redondear2_(abonosPreviosPrestUsd),
      montoPrestacionesUsd: redondear2_(montoPrestPendiente),
      diasVacaciones: redondear2_(diasVac),
      montoVacacionesUsd: redondear2_(montoVac),
      diasUtilidades: redondear2_(diasUtil),
      montoUtilidadesUsd: redondear2_(montoUtil),
      diasSemana: diasSemana,
      montoSemanaUsd: redondear2_(montoSemana),
      adicionalesUsd: redondear2_(adicionalesUsd),
      descuentoFaltasUsd: redondear2_(descuentosFaltasUsd)
    },
    totales: {
      totalBrutoUsd: redondear2_(totalBrutoExacto),
      deudaDescontadaUsd: redondear2_(deudaDescontadaUsd),
      saldoDeudaPendienteUsd: redondear2_(Math.max(0, deudaActualUsd - deudaDescontadaUsd)),
      totalNetoUsd: redondear2_(totalNetoExacto),
      totalBrutoBs: totalBrutoBs,
      totalNetoBs: totalNetoBs,
      totalDiasBeneficios: redondear2_(diasPrest + diasVac + diasUtil)
    }
  };

  resultado.resumen80mm = _construirResumen80mm_({
    idTx: "",
    fecha: fechaEgresoISO,
    fechaIngreso: resultado.trabajador.fechaIngreso,
    fechaEgreso: fechaEgresoISO,
    periodoCubierto: String(p.periodoCubierto || ""),
    nombre: resultado.trabajador.nombre,
    cedula: cedulaStr,
    antiguedad: antiguedad,
    tasa: tasa,
    desglose: resultado.desglose,
    totales: resultado.totales,
    detSemana: montoSemana,
    detPrestaciones: montoPrestPendiente,
    detVacaciones: montoVac,
    detUtilidades: montoUtil,
    adicionales: Array.isArray(p.adicionales) ? p.adicionales : [],
    deudaAnterior: deudaActualUsd,
    deudaDescontadaUsd: deudaDescontadaUsd,
    descuentoFaltas: descuentosFaltasUsd,
    nuevoSaldoDeuda: resultado.totales.saldoDeudaPendienteUsd,
    retenidoPrestacionesUsd: 0
  }, esFiniquito ? "LIQUIDACION_FINAL" : "CORTE_INFORMATIVO");

  return resultado;
}

function registrarLiquidacionTrabajador(payload) {
  var p = payload || {};
  var lock = LockService.getScriptLock();
  var tomoLockAqui = false;
  if (!lock.hasLock()) {
    if (!lock.tryLock(30000)) return { status: "ERROR", mensaje: "Sistema ocupado, reintenta" };
    tomoLockAqui = true;
  }

  try {
    var calc = calcularLiquidacionTrabajador(p);
    if (calc.status !== "SUCCESS") return calc;

    var ss = obtenerSpreadsheet();
    var hojaNomina = ss.getSheetByName("NOMINA_PERSONAL");
    var hojaSaldos = ss.getSheetByName("SALDOS");
    var hojaHist = ss.getSheetByName("HISTORIAL");
    var hojaRecibos = ss.getSheetByName("RECIBOS_DETALLE");
    if (!hojaNomina || !hojaSaldos || !hojaHist || !hojaRecibos) {
      return { status: "ERROR", mensaje: "Faltan pestanas requeridas" };
    }

    var idempKey = String(p.idempotenciaKey || "").trim();
    if (idempKey && hojaRecibos.getLastRow() >= 2) {
      var existentes = hojaRecibos.getRange(2, 1, hojaRecibos.getLastRow() - 1, 5).getValues();
      for (var k = 0; k < existentes.length; k++) {
        if (String(existentes[k][4] || "").indexOf('"idempotenciaKey":"' + idempKey + '"') !== -1) {
          return { status: "SUCCESS", duplicado: true, idTx: String(existentes[k][0] || "") };
        }
      }
    }

    var totalNetoBs = calc.totales.totalNetoBs;
    var cuentaOrigen = String(p.cuentaOrigen || "").trim();
    var comisionBs = 0;
    var egresoTotalBs = 0;
    var saldoOrigenNuevo = null;

    if (totalNetoBs > 0) {
      if (!cuentaOrigen) return { status: "ERROR", mensaje: "Falta cuentaOrigen para el pago" };
      var ctaInfo = buscarCuenta(cuentaOrigen);
      if (ctaInfo.moneda !== "BS") {
        return { status: "ERROR", mensaje: "cuentaOrigen debe ser una cuenta en BS" };
      }
      var esInterbancario = Boolean(p.esInterbancario);
      comisionBs = esInterbancario ? redondear2_(parseNumeroGas_(p.comisionBs)) : 0;
      egresoTotalBs = redondear2_(totalNetoBs + comisionBs);

      var saldoActual = parseNumeroGas_(actualizarSaldoEnHojaSaldos(hojaSaldos, cuentaOrigen, -egresoTotalBs, true));
      saldoOrigenNuevo = redondear2_(saldoActual);
    }

    var ahora = new Date();
    var tz = "America/Caracas";
    var idTx = "TX-LIQ-" + Math.floor(ahora.getTime() / 1000);
    var fechaSqlStr = Utilities.formatDate(ahora, tz, "yyyy-MM-dd HH:mm:ss");
    var tasaUsdt = redondear2_(parseNumeroGas_(obtenerTasa(calc.trabajador.fechaEgreso, "USDT")));
    var origenHist = egresoTotalBs > 0 ? cuentaOrigen : "";
    var origenFondos = String(p.origenFondos || "ACUMULADO").trim().toUpperCase();

    var conceptoHist = "LIQUIDACION_FINAL LOTTT - " + calc.trabajador.nombre +
      " (" + calc.trabajador.idTrabajador + ")" +
      " | Bruto: $" + calc.totales.totalBrutoUsd.toFixed(2) +
      " | Deuda desc: $" + calc.totales.deudaDescontadaUsd.toFixed(2) +
      " | Neto: $" + calc.totales.totalNetoUsd.toFixed(2) +
      (comisionBs > 0 ? " | Comision bancaria " + comisionBs.toFixed(2) + " Bs" : "") +
      (egresoTotalBs > 0 ? " | " + cuentaOrigen + ": " + egresoTotalBs.toFixed(2) + " BS" : " | CRUCE_DEUDA") +
      (idempKey ? " | IDEMP:" + idempKey : "");

    hojaHist.appendRow([
      idTx, ahora, "LIQUIDACION_FINAL", origenHist, calc.trabajador.nombre,
      egresoTotalBs, "BS", totalNetoBs, comisionBs, conceptoHist,
      calc.parametros.tasa, tasaUsdt, "NOMINA", "N", origenFondos,
      fechaSqlStr, calc.parametros.tasa, calc.parametros.fuenteTasa, egresoTotalBs,
      "LIQUIDACION_FINAL", egresoTotalBs > 0 ? cuentaOrigen : "N/A", "N/A", ""
    ]);

    hojaNomina.getRange(calc.trabajador.fila, 9).setValue("INACTIVO");
    hojaNomina.getRange(calc.trabajador.fila, 10).setValue(calc.totales.saldoDeudaPendienteUsd);
    hojaNomina.getRange(calc.trabajador.fila, 12).setValue(calc.trabajador.fechaEgreso);

    var retPrest = redondear2_(parseNumeroGas_(p.retenidoPrestacionesUsd));
    var detalle = {
      idTx: idTx,
      fecha: fechaSqlStr,
      fechaIngreso: calc.trabajador.fechaIngreso,
      fechaEgreso: calc.trabajador.fechaEgreso,
      periodoCubierto: String(p.periodoCubierto || ""),
      tipoHoja: "LIQUIDACION_FINAL",
      idTrabajador: calc.trabajador.idTrabajador,
      nombre: calc.trabajador.nombre,
      cedula: calc.trabajador.cedula,
      antiguedad: calc.antiguedad,
      desglose: calc.desglose,
      totales: calc.totales,
      detSemana: calc.desglose.montoSemanaUsd,
      detPrestaciones: calc.desglose.montoPrestacionesUsd,
      detVacaciones: calc.desglose.montoVacacionesUsd,
      detUtilidades: calc.desglose.montoUtilidadesUsd,
      adicionales: Array.isArray(p.adicionales) ? p.adicionales : [],
      deudaAnterior: calc.trabajador.deudaActualUsd,
      descuentoFaltas: calc.desglose.descuentoFaltasUsd,
      nuevoSaldoDeuda: calc.totales.saldoDeudaPendienteUsd,
      retenidoPrestacionesUsd: retPrest,
      totalBrutoUsd: calc.totales.totalBrutoUsd,
      deudaDescontadaUsd: calc.totales.deudaDescontadaUsd,
      totalNetoUsd: calc.totales.totalNetoUsd,
      totalNetoBs: totalNetoBs,
      tasa: calc.parametros.tasa,
      comisionBs: comisionBs,
      cuenta: egresoTotalBs > 0 ? (cuentaOrigen + ": " + egresoTotalBs.toFixed(2)) : "CRUCE_DEUDA",
      idempotenciaKey: idempKey
    };
    detalle.resumen80mm = _construirResumen80mm_(detalle, "LIQUIDACION_FINAL");

    hojaRecibos.appendRow([
      idTx, fechaSqlStr, calc.trabajador.cedula, "LIQUIDACION_FINAL", JSON.stringify(detalle)
    ]);

    return {
      status: "SUCCESS",
      idTx: idTx,
      saldoOrigenNuevo: saldoOrigenNuevo,
      calculo: calc
    };
  } finally {
    if (tomoLockAqui && lock.hasLock()) lock.releaseLock();
  }
}

function guardarCorteTrabajador(payload) {
  var p = payload || {};
  var lock = LockService.getScriptLock();
  var tomoLockAqui = false;
  if (!lock.hasLock()) {
    if (!lock.tryLock(30000)) return { status: "ERROR", mensaje: "Sistema ocupado, reintenta" };
    tomoLockAqui = true;
  }

  try {
    var calc = calcularLiquidacionTrabajador(p);
    if (calc.status !== "SUCCESS") return calc;

    var ss = obtenerSpreadsheet();
    var hojaRecibos = ss.getSheetByName("RECIBOS_DETALLE");
    if (!hojaRecibos) return { status: "ERROR", mensaje: "Falta la pestana RECIBOS_DETALLE" };

    var ahora = new Date();
    var tz = "America/Caracas";
    var folio = "CORTE-" + Utilities.formatDate(ahora, tz, "yyyyMMdd-HHmmss") + "-" + ("0" + Math.floor(Math.random() * 100)).slice(-2);
    var fechaSqlStr = Utilities.formatDate(ahora, tz, "yyyy-MM-dd HH:mm:ss");

    var detalle = {
      idTx: folio,
      fecha: fechaSqlStr,
      fechaIngreso: calc.trabajador.fechaIngreso,
      fechaEgreso: calc.trabajador.fechaEgreso,
      periodoCubierto: String(p.periodoCubierto || ""),
      tipoHoja: "CORTE_INFORMATIVO",
      idTrabajador: calc.trabajador.idTrabajador,
      nombre: calc.trabajador.nombre,
      cedula: calc.trabajador.cedula,
      antiguedad: calc.antiguedad,
      desglose: calc.desglose,
      totales: calc.totales,
      detSemana: calc.desglose.montoSemanaUsd,
      detPrestaciones: calc.desglose.montoPrestacionesUsd,
      detVacaciones: calc.desglose.montoVacacionesUsd,
      detUtilidades: calc.desglose.montoUtilidadesUsd,
      adicionales: Array.isArray(p.adicionales) ? p.adicionales : [],
      deudaAnterior: calc.trabajador.deudaActualUsd,
      descuentoFaltas: calc.desglose.descuentoFaltasUsd,
      nuevoSaldoDeuda: calc.totales.saldoDeudaPendienteUsd,
      retenidoPrestacionesUsd: redondear2_(parseNumeroGas_(p.retenidoPrestacionesUsd)),
      totalBrutoUsd: calc.totales.totalBrutoUsd,
      deudaDescontadaUsd: calc.totales.deudaDescontadaUsd,
      totalNetoUsd: calc.totales.totalNetoUsd,
      totalNetoBs: calc.totales.totalNetoBs,
      tasa: calc.parametros.tasa
    };
    detalle.resumen80mm = _construirResumen80mm_(detalle, "CORTE_INFORMATIVO");

    hojaRecibos.appendRow([folio, fechaSqlStr, calc.trabajador.cedula, "CORTE_INFORMATIVO", JSON.stringify(detalle)]);
    return { status: "SUCCESS", folio: folio, calculo: calc };
  } finally {
    if (tomoLockAqui && lock.hasLock()) lock.releaseLock();
  }
}

function obtenerHistorialRecibos(payload) {
  var p = payload || {};
  var ss = obtenerSpreadsheet();
  var hojaRecibos = ss.getSheetByName("RECIBOS_DETALLE");
  if (!hojaRecibos || hojaRecibos.getLastRow() < 2) {
    return { status: "SUCCESS", recibos: [] };
  }

  var tz = "America/Caracas";
  var fechaDesde = _normalizarFecha((p.fechaDesde || "").toString().trim(), tz);
  var fechaHasta = _normalizarFecha((p.fechaHasta || "").toString().trim(), tz);
  var filtroTipo = String(p.tipo || "TODOS").trim().toUpperCase();
  var cedFiltro = String(p.cedula || "").replace(/[^0-9]/g, "");
  var limite = Math.min(200, Math.max(1, parseInt(p.limite || 50, 10) || 50));

  var rows = hojaRecibos.getRange(2, 1, hojaRecibos.getLastRow() - 1, 5).getValues();
  var out = [];

  for (var i = rows.length - 1; i >= 0 && out.length < limite; i--) {
    var r = rows[i];
    var idTx = String(r[0] || "").trim();
    var fechaNorm = _normalizarFecha(r[1], tz);
    var colC = String(r[2] || "").trim();
    var tipoHoja = String(r[3] || "").trim().toUpperCase();
    var det = {};
    try { det = JSON.parse(String(r[4] || "{}")); } catch (e) { det = {}; }

    var esSoloDigitos = /^\d+$/.test(colC.replace(/[^0-9]/g, "")) && !/[A-Za-z]{3,}/.test(colC);
    var cedula = String(det.cedula || (esSoloDigitos ? colC : "")).trim();
    var nombre = String(det.nombre || (!esSoloDigitos ? colC : "")).trim();

    if (cedFiltro && cedula.replace(/[^0-9]/g, "") !== cedFiltro) continue;
    if (fechaDesde && fechaNorm && fechaNorm < fechaDesde) continue;
    if (fechaHasta && fechaNorm && fechaNorm > fechaHasta) continue;

    if (filtroTipo === "LIQUIDACIONES" && tipoHoja.indexOf("LIQUIDACION") === -1) continue;
    if (filtroTipo === "CORTES" && tipoHoja.indexOf("CORTE") === -1) continue;
    if (filtroTipo === "CORTES_Y_LIQ" && tipoHoja.indexOf("CORTE") === -1 && tipoHoja.indexOf("LIQUIDACION") === -1) continue;

    var detConMeta = Object.assign({ idTx: idTx, fecha: fechaNorm || String(r[1] || ""), cedula: cedula, nombre: nombre }, det);
    var resumen80mm = det.resumen80mm || _construirResumen80mm_(detConMeta, tipoHoja);

    out.push({
      idTx: idTx,
      fecha: fechaNorm || String(r[1] || ""),
      cedula: cedula,
      nombre: nombre,
      tipoHoja: tipoHoja,
      tipoLabel: det.tipo || tipoHoja,
      totalBrutoUsd: redondear2_(parseNumeroGas_(det.totalBrutoUsd !== undefined ? det.totalBrutoUsd : det.montoBrutoUSD)),
      deudaDescontadaUsd: redondear2_(parseNumeroGas_(det.deudaDescontadaUsd !== undefined ? det.deudaDescontadaUsd : det.descuentoDeuda)),
      totalNetoUsd: redondear2_(parseNumeroGas_(det.totalNetoUsd !== undefined ? det.totalNetoUsd : det.montoUSD)),
      totalNetoBs: redondear2_(parseNumeroGas_(det.totalNetoBs !== undefined ? det.totalNetoBs : det.montoBs)),
      tasa: parseNumeroGas_(det.tasa),
      cuenta: String(det.cuenta || ""),
      detalle: det,
      resumen80mm: resumen80mm,
      textoRecibo: _formatearTextoRecibo_(detConMeta, tipoHoja)
    });
  }

  return { status: "SUCCESS", recibos: out };
}

function testLiquidacionLotttV2() {
  return calcularLiquidacionTrabajador({
    cedula: "28176835",
    fechaIngreso: "2026-08-31",
    fechaEgreso: "2026-12-31",
    tipoOperacion: "LIQUIDACION_FINAL",
    sueldoMensualUsd: 40,
    montoSemanaUsd: 40,
    diasSemana: 7,
    tasa: 950,
    fuenteTasa: "BCV"
  });
}

function obtenerRemanentePrestaciones_(cedula) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("RECIBOS_DETALLE");
  if (!sheet) return 0;
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var data = sheet.getRange(2, 1, last - 1, 5).getValues();
  var cedClean = (cedula || "").toString().replace(/[^0-9]/g, "");
  var total = 0;
  for (var i = 0; i < data.length; i++) {
    var tipo = (data[i][3] || "").toString().toUpperCase();
    if (tipo.indexOf("LIQUIDACION") !== -1) continue;
    try {
      var j = JSON.parse(data[i][4] || "{}");
      var cedFila = (data[i][2] || "").toString().replace(/[^0-9]/g, "");
      var cedJson = (j.cedula || "").toString().replace(/[^0-9]/g, "");
      if (cedFila !== cedClean && cedJson !== cedClean) continue;
      total += _num15_(j.retenidoPrestacionesUsd || 0);
      total -= _num15_(j.remanentePagadoUsd || 0);
    } catch (e) {}
  }
  return _r2_15_(Math.max(0, total));
}

function actualizarEstadoTrabajador(p) {
  p = p || {};
  var estado = String(p.estado || p.nuevoEstado || "").trim().toUpperCase();
  if (estado === "BAJA" || estado === "INACTIVO" || estado === "RETIRADO") {
    return darDeBajaTrabajador(p);
  }
  var ss = obtenerSpreadsheet();
  var sh = ss.getSheetByName("NOMINA_PERSONAL");
  if (!sh) return { status: "ERROR", mensaje: "No existe la hoja NOMINA_PERSONAL" };

  var cedClean = String(p.cedula || "").replace(/[^0-9]/g, "");
  var nombreBuscado = String(p.nombre || "").trim().toUpperCase();
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return { status: "ERROR", mensaje: "NOMINA_PERSONAL sin registros" };

  var rows = sh.getRange(2, 1, lastRow - 1, sh.getLastColumn()).getValues();
  for (var i = 0; i < rows.length; i++) {
    var cedFila = String(rows[i][2] || rows[i][0] || "").replace(/[^0-9]/g, "");
    var nomFila = String(rows[i][1] || "").trim().toUpperCase();
    if ((cedClean && cedFila === cedClean) || (!cedClean && nombreBuscado && nomFila === nombreBuscado)) {
      var filaReal = i + 2;
      var estadoFinal = estado || "ACTIVO";
      sh.getRange(filaReal, 9).setValue(estadoFinal);
      return {
        status: "OK",
        mensaje: "Estado actualizado",
        cedula: rows[i][2] || rows[i][0],
        nombre: rows[i][1],
        estado: estadoFinal
      };
    }
  }
  return { status: "ERROR", mensaje: "Trabajador no encontrado en NOMINA_PERSONAL" };
}