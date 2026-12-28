// Spanish translations for Plotify
export const translations = {
  // App metadata
  app: {
    title: "Parcela Jalisco",
    subtitle: "Sistema de Gestión de Aportes",
  },

  // Navigation
  navigation: {
    home: "Inicio",
    income: "Aportes",
    otherIncome: "Otros Ingresos",
    expenses: "Gastos",
    lots: "Lotes",
    quotas: "Cuotas",
    accounts: "Cuentas",
    admin: "Admin",
  },

  // Authentication
  auth: {
    login: "Iniciar Sesión",
    signInWithGoogle: "Ingresar con Google",
    signingIn: "Iniciando Sesión...",
    logout: "Cerrar Sesión",
    signingOut: "Cerrando Sesión...",
    admin: "Admin",
    owner: "Propietario",
    treasurer: "Tesorero",
  },

  // Password sign-in
  password: {
    email: "Correo",
    password: "Contraseña",
    newPassword: "Nueva contraseña",
    currentPassword: "Contraseña actual",
    confirmPassword: "Repite la contraseña",
    signIn: "Ingresar",
    or: "o",
    forgot:
      "¿Olvidaste tu contraseña? Pide un enlace nuevo a un administrador.",
    invalidLogin:
      "El correo o la contraseña no son correctos. Después de varios intentos fallidos, espera 15 minutos.",
    myPassword: "Mi contraseña",
    createTitle: "Crear contraseña",
    changeTitle: "Cambiar contraseña",
    createDescription: (email: string) =>
      `Úsala con ${email} para entrar a Plotify y conectar Claude. También puedes seguir entrando con Google.`,
    changeDescription:
      "Al cambiarla se cierran las sesiones abiertas con la contraseña anterior y se desconecta Claude.",
    rules: "Mínimo 10 caracteres.",
    save: "Guardar contraseña",
    saved: "Contraseña guardada.",
    goToLogin: "Ir a iniciar sesión",
    tooShort: "La contraseña debe tener al menos 10 caracteres",
    tooLong: "La contraseña debe tener máximo 128 caracteres",
    mismatch: "Las contraseñas no coinciden",
    currentInvalid:
      "La contraseña actual no es correcta. Después de varios intentos fallidos, espera 15 minutos.",
    linkInvalid:
      "Este enlace no es válido o ya venció. Pide uno nuevo a un administrador.",
    linkTitle: "Elige tu contraseña",
    linkDescription: "La usarás con tu correo para entrar a Plotify.",
    createLink: "Crear enlace de contraseña",
    linkReady: (email: string) => `Enlace para ${email}`,
    linkInstructions:
      "Envíalo solo a esa persona. Sirve una vez y vence en 48 horas. La contraseña actual, si tiene, sigue funcionando hasta que elija una nueva.",
    copyLink: "Copiar enlace",
    copied: "Copiado",
    hasPassword: "Con contraseña",
    roleRequired:
      "Solo los administradores y el Tesorero pueden conectar Claude con Plotify.",
  },

  // Connection between Claude and Plotify (MCP server)
  mcp: {
    loginTitle: "Conectar Claude con Plotify",
    loginDescription:
      "Ingresa con tu cuenta de administrador o Tesorero para continuar.",
    loginError:
      "No se pudo iniciar sesión. Solo los administradores y el Tesorero pueden conectar Claude. Vuelve a intentarlo desde Claude.",
    consentTitle: "Autorizar acceso",
    consentDescription: (clientName: string) =>
      `${clientName} podrá consultar y registrar información en Plotify a tu nombre.`,
    consentReadOnly: (clientName: string) =>
      `${clientName} podrá consultar la información de Plotify a tu nombre. No podrá registrar, cambiar ni aprobar nada.`,
    consentRedirect: "Al autorizar volverás a",
    consentInvalid:
      "Esta solicitud no es válida o ya venció. Vuelve a intentarlo desde Claude.",
    allow: "Autorizar",
    deny: "Cancelar",
    requestError: "No se pudo completar la solicitud. Intenta de nuevo.",
    roleRequired: "Se requiere el rol de administrador o Tesorero en Plotify.",
    whoamiTitle: "Ver mi cuenta",
    whoamiDescription:
      "Muestra con qué cuenta y rol está conectado Claude a Plotify.",
    queryError:
      "No se pudo consultar Plotify. No hay datos para mostrar; intenta de nuevo.",
    lotNotFound: (lotNumber: string) =>
      `No existe el lote "${lotNumber}". Búscalo con search_lots.`,
    lotRequired: "Indica el número de lote para este reporte.",
    registrationError:
      "No se pudo confirmar el registro. Reintenta con los mismos datos y el mismo confirmationToken: no se duplicará.",
    amountRequired: "Indica un monto mayor que cero, en pesos",
    descriptionRequired: "Indica qué se pagó",
    futureDate: "La fecha es futura. Confírmala antes de registrar.",
    updatesLotPayer:
      "Los datos del aportante difieren de los guardados en el lote. Al registrar, también se actualizarán en el lote.",
    payerPending:
      "Se guardará sin tercero ni número de recibo. El recibo se genera al completar esos datos en la web, editando el aporte.",
    duplicateFound:
      "Ya hay registros parecidos y no se guardó nada. Muéstralos al usuario y usa allowDuplicate solo si confirma que es otro pago.",
    notConfirmed:
      "Los datos no coinciden con lo que se preparó y no se guardó nada. Prepara el registro otra vez y pide confirmación.",
    registeredNextStep:
      "Quedó pendiente de aprobación del Tesorero. Si el usuario envió el comprobante, adjúntalo con attach_receipt_file.",
    payerUnchanged:
      "El lote ya tiene esos datos del tercero. No hay nada que cambiar.",
    replacesLotPayer:
      "El lote ya tiene un tercero. Estos datos reemplazan a los guardados.",
    lotPayerError:
      "No se pudo confirmar el cambio. Reintenta con los mismos datos y el mismo confirmationToken.",
    attachError:
      "No se pudo confirmar que el archivo quedó adjunto. Reintenta con los mismos datos.",
    alreadyHasFile:
      "El registro ya tiene otro comprobante y no se cambió. Reemplazarlo solo es posible en la web.",
    receiptNumberError:
      "No se pudo confirmar que el número quedó guardado. Reintenta con los mismos datos.",
    alreadyHasNumber:
      "El registro ya tiene otro número de comprobante y no se cambió. Cambiarlo solo es posible en la web.",
    recordNotFound: "No existe un registro con ese número.",
    // Names and descriptions Claude reads to choose a tool
    tools: {
      prepareContribution: {
        title: "Preparar aporte",
        description:
          "Valida un aporte sin guardarlo y devuelve el resumen, los errores y los posibles duplicados. Úsala siempre antes de create_contribution. Si falta un dato, pregúntalo; nunca lo inventes. Los datos del aportante se toman del lote si no los envías; si faltan, pregunta si se dejan pendientes (payerPending).",
      },
      createContribution: {
        title: "Registrar aporte",
        description:
          "Guarda un aporte ya preparado y, si tiene tercero, le asigna un número de recibo consecutivo. Úsala solo después de mostrar el resumen de prepare_contribution y de que el usuario lo confirme. Envía exactamente los mismos datos.",
      },
      prepareExpense: {
        title: "Preparar gasto",
        description:
          "Valida un gasto sin guardarlo y devuelve el resumen, los errores y los posibles duplicados. Úsala siempre antes de create_expense. Si falta un dato, pregúntalo; nunca lo inventes.",
      },
      createExpense: {
        title: "Registrar gasto",
        description:
          "Guarda un gasto ya preparado. Úsala solo después de mostrar el resumen de prepare_expense y de que el usuario lo confirme. Envía exactamente los mismos datos.",
      },
      attachReceiptFile: {
        title: "Adjuntar comprobante",
        description:
          "Enlaza un archivo de Google Drive con un aporte o gasto que no tiene comprobante. Antes, sube el archivo con el conector de Google Drive a la carpeta del año, dentro de Ingresos o Gastos, con un nombre como 2026-12-13_lote-20_001.jpeg. No cambies los permisos del archivo: esas carpetas ya están compartidas con quienes deben verlo.",
      },
      setReceiptNumber: {
        title: "Guardar número de comprobante",
        description:
          "Guarda el número que aparece en el comprobante de un aporte o gasto que no lo tiene. No lo cambia si ya tiene uno. Cópialo tal como se ve; si no se lee bien, pregunta.",
      },
      prepareLotPayer: {
        title: "Preparar tercero de un lote",
        description:
          "Valida los datos del tercero (aportante) de un lote sin guardarlos y muestra qué cambiaría. Envía solo los datos que da el usuario; los demás se conservan. Úsala siempre antes de update_lot_payer. Si falta un dato para el recibo, pregúntalo; nunca lo inventes.",
      },
      updateLotPayer: {
        title: "Guardar tercero de un lote",
        description:
          "Guarda en el lote los datos del tercero ya preparados. No cambia los aportes ni los recibos existentes. Úsala solo después de mostrar los cambios de prepare_lot_payer y de que el usuario los confirme. Envía exactamente los mismos datos.",
      },
      searchLots: {
        title: "Buscar lotes",
        description:
          "Busca lotes por número o propietario y muestra cuánto debe cada uno, en pesos colombianos.",
      },
      lotStatement: {
        title: "Estado de cuenta de un lote",
        description:
          "Deuda, cuotas y pagos de un lote. Usa el número exacto; si no lo tienes, búscalo con search_lots.",
      },
      fundBalances: {
        title: "Saldos de los fondos",
        description:
          "Ingresos, gastos y saldo de mantenimiento, obras y otros, más el consolidado, en pesos colombianos.",
      },
      pending: {
        title: "Pendientes de aprobar",
        description:
          "Registros que el Tesorero aún no aprueba. Aprobar solo es posible en la web de Plotify.",
      },
      missingFiles: {
        title: "Registros sin comprobante",
        description: "Registros que no tienen archivo de comprobante adjunto.",
      },
      possibleDuplicates: {
        title: "Posibles duplicados",
        description:
          "Aportes y gastos que podrían estar registrados dos veces. Son coincidencias por revisar, no errores confirmados.",
      },
      receivingAccounts: {
        title: "Cuentas receptoras",
        description: "Cuentas activas donde se reciben los aportes.",
      },
      whatsappReport: {
        title: "Reporte para WhatsApp",
        description:
          "Genera el informe general o el de un lote, con el mismo texto que los botones de la web. Entrégalo completo y sin cambios, en un bloque de código, para que se pueda copiar.",
      },
    },
    inputs: {
      lotQuery: "Número de lote o nombre del propietario, completo o parcial",
      lotNumber: "Número exacto del lote",
      kind: "Tipo de registro: contribution (aporte), expense (gasto) u other_income (otro ingreso). Sin valor, incluye todos",
      limit: "Máximo de resultados; los totales siempre cuentan todos",
      reportKind: "general (toda la parcela) o lot (un lote)",
      reportLot: "Número exacto del lote. Obligatorio si el reporte es lot",
      allYears:
        "En el reporte de un lote, incluye todos los años en vez de solo el actual",
      fund: "Fondo: maintenance (mantenimiento), works (obras) u others (otros)",
      amount: "Monto en pesos colombianos, entero y sin separadores",
      date: "Fecha del pago, AAAA-MM-DD",
      description: "Descripción corta del aporte",
      expenseDescription: "Qué se pagó",
      category: "Categoría del gasto",
      expenseReceiptNumber: "Número de factura o recibo del gasto",
      paymentMethod: "transfer (transferencia) o cash (efectivo)",
      transferChannel:
        "Solo para transferencias: bank_transfer (bancaria) o bre_b (llave Bre-B). Omítelo si la cuenta receptora tiene un solo canal: se toma de ella",
      paymentReference: "Número de referencia que aparece en el comprobante",
      receivingAccountId:
        "Id de la cuenta que recibió el pago, según list_receiving_accounts. En efectivo, la cuenta del titular que lo recibió",
      payer:
        "Dato del aportante. Omítelo para usar el guardado en el lote; envíalo solo si el usuario lo da",
      payerPending:
        "true solo si el usuario pide dejar el tercero pendiente. Descarta los datos del aportante, incluso los del lote",
      lotPayer:
        "Dato del tercero del lote. Envíalo solo si el usuario lo da; si lo omites, se conserva el guardado",
      attachKind: "Tipo de registro: contribution (aporte) o expense (gasto)",
      attachRecordId: "Id del registro, según create_* o list_missing_files",
      receiptNumber: "Número del comprobante, exactamente como aparece en él",
      driveFileId: "Id del archivo que devolvió Google Drive, no el enlace",
      driveFileName: "Nombre del archivo en Google Drive",
      confirmationToken: "Valor que devolvió la herramienta prepare_*",
      allowDuplicate: "true solo si el usuario confirma que no es un duplicado",
    },
  },

  // Quotas covered by each contribution
  quotaCoverage: {
    months: [
      "Ene",
      "Feb",
      "Mar",
      "Abr",
      "May",
      "Jun",
      "Jul",
      "Ago",
      "Sep",
      "Oct",
      "Nov",
      "Dic",
    ],
    initialDebt: "Saldo inicial",
    installment: "abono",
    remainder: "resto",
    credit: "Saldo a favor",
  },

  // Common actions and buttons
  actions: {
    new: "Nuevo",
    edit: "Editar",
    save: "Guardar",
    update: "Actualizar",
    create: "Crear",
    delete: "Eliminar",
    cancel: "Cancelar",
    confirm: "Confirmar",
    filter: "Filtrar",
    search: "Buscar",
    export: "Exportar",
    import: "Importar",
    uploadFile: "Subir archivo",
    viewReceipt: "Ver Comprobante",
    viewDetail: "Ver detalle",
    approve: "Aprobar",
    unapprove: "Desaprobar",
    viewHistory: "Ver historial",
    openMenu: "Abrir acciones",
  },

  // Common labels and fields
  labels: {
    // Basic fields
    lot: "Lote",
    owner: "Propietario",
    amount: "Monto",
    date: "Fecha",
    description: "Descripción",
    category: "Categoría",
    type: "Tipo",
    year: "Año",
    month: "Mes",
    actions: "Acciones",
    receiptNumber: "Referencia",
    support: "Soporte",
    thirdPartyReceipt: "Recibo",
    receiptFile: "Comprobante",
    name: "Nombre",

    // Financial terms
    income: "Aportes",
    expenses: "Gastos",
    balance: "Saldo",
    total: "Total",
    maintenance: "Mantenimientos",
    works: "Obras",
    others: "Otros",
    totalContributions: "Total Aportes",
    consolidated: "Consolidado",
    clickForDetails: "Haz clic para ver detalles",
    breakdownOf: "Desglose de",

    // Quantities
    payments: "pagos",
    results: "resultados",
    result: "resultado",
    summary: "Resumen",
    summaryByLot: "Resumen por Lote",
    lotDetail: "Detalle por Lote",
    list: "Vista por Comprobante",
    view: "Vista",
    filters: "Filtros",
    goToLot: "Ir a Lote:",

    // WhatsApp contact
    whatsappPhone: "Teléfono WhatsApp (contacto directo)",

    // Quota related labels
    quotas: "Cuotas",
    quota: "Cuota",
    dueDate: "Vencimiento",
    stage: "Etapa",
    status: "Estado",
    current: "Al día",
    overdue: "Debe",
    initialDebt: "Deuda Inicial",

    // Approval workflow labels
    reconciliation: "Conciliación",
    pending: "Pendiente",
    approved: "Aprobado",
    approvalNote: "Nota de validación",
    role: "Rol",
    approvedBy: "Validado por",
    approvalHistory: "Historial de validación",

    // Financial summary labels
    totalPaid: "Total Pagado",
    totalOwed: "Total Adeudado",
    contributionsMade: "Aportes realizados",
    initialDebtBalance: "Saldo pendiente inicial",
    paid: "Pagado",
    owes: "Debe",
    totalLots: "Total Lotes",
    totalDebt: "Cartera",
    overdueLots: "atrasados",
    maintenanceActiveFrom: "Activo desde (mantenimiento)",
    activeSince: "Activo",
    noData: "Sin datos",
    contributions: "Aportes",
    outstandingBalance: "Saldo Adeudado",
    totalOutstandingDebt: "Total Deuda",
    sortBy: "Ordenar por",
    viewAsCards: "Ver como tarjetas",
    viewAsList: "Ver como lista",
    evolutionChart: "Evolución de Ingresos y Egresos",
    noChartData: "No hay datos suficientes para mostrar la gráfica",
  },

  // Status messages
  status: {
    loading: "Cargando...",
    processing: "Procesando...",
  },

  // Form placeholders and options
  placeholders: {
    selectLot: "Seleccionar lote",
    selectLots: "Seleccionar lotes",
    optionalDescription: "Descripción opcional",
    categoryExample: "ej. Jardinería, Seguridad, Servicios",
    lotIdExample: "ej. 22, E2-1, 18 y 19",
    ownerName: "Ingrese el nombre del propietario",
    whatsappPhone: "573001234567 (código de país + número, sin +)",
    search: "Buscar...",
    receiptNumber: "ej. 001234, FV-001",
    approvalNoteOptional: "Nota opcional",
    userEmail: "correo@ejemplo.com",
    userName: "Nombre (opcional)",
  },

  // Filter options
  filters: {
    all: "Todos",
    allIncome: "Todos los Aportes",
    allLots: "Todos los Lotes",
    allExpenses: "Todos los Gastos",
    allOtherIncome: "Todos los Otros Ingresos",
    allYears: "Todos los Años",
  },

  // Modal and form titles
  titles: {
    // Contributions
    newContribution: "Nuevo Aporte",
    editContribution: "Editar Aporte",
    registerContribution: "Registrar Nuevo Aporte",

    // Expenses
    newExpense: "Nuevo Gasto",
    editExpense: "Editar Gasto",
    registerExpense: "Registrar Nuevo Gasto",

    // Other income
    newOtherIncome: "Nuevo Ingreso",
    editOtherIncome: "Editar Ingreso",
    registerOtherIncome: "Registrar Otro Ingreso",

    // Lots
    newLot: "Nuevo Lote",
    editLot: "Editar Lote",

    // Quotas
    quotasSystem: "Sistema de Cuotas",
    quotasDashboard: "Panel de Cuotas",
    newQuota: "Nueva Cuota",
    editQuota: "Editar Cuota",
    quotaConfiguration: "Configuración de Cuotas",
    quotaTypesMaintenance: "Mantenimiento",
    quotaTypesWorks: "Obras",
    quotaAmountPlaceholder: "60000",
    quotaDescriptionPlaceholder: "Descripción de la cuota",
    quotaStages: "Etapas",
    quotaStage1: "Etapa 1",
    quotaStage2: "Etapa 2",
    quotaDeleteConfirmation:
      "¿Estás seguro de que quieres eliminar esta cuota? Esta acción no se puede deshacer.",
    noQuotasConfigured: "No hay cuotas configuradas",
    quotaSummary: "Resumen de Cuotas",
    viewQuotas: "Ver cuotas",
    quotaBreakdown: "Estado de Cuotas",

    // Grid headers
    maintenanceContributions: "Aportes de Mantenimiento",
    worksContributions: "Aportes de Obras",
    othersContributions: "Otros Aportes",
    maintenanceExpenses: "Gastos de Mantenimiento",
    worksExpenses: "Gastos de Obras",

    // Lot page specific
    lotPage: "Página del Lote",
    paymentHistory: "Historial de Pagos",
    paymentSummary: "Resumen de Pagos",
    totalPayments: "Pagos totales",
    thisYear: "Este año",
    thisMonth: "Este mes",

    // Fund types
    maintenanceFund: "Fondo de Mantenimiento",
    worksFund: "Fondo de Obras",
    othersFund: "Fondo de Otros Aportes",
    consolidatedFund: "Total Consolidado",
    financialSummary: "Resumen Financiero",

    // Stats
    totalLots: "Total de Lotes",
    contributionsThisMonth: "Aportes este mes",
    expensesThisMonth: "Gastos este mes",

    // User management
    addUser: "Agregar Usuario",
    editUser: "Editar Usuario",
    approvalHistoryTitle: "Historial de validación",
  },

  // Admin section
  admin: {
    title: "Configuración de Administrador",
    description:
      "Gestiona las configuraciones y herramientas de administración de Plotify",
    backupTab: "Backup & Exportación",
    restoreTab: "Restauración",
    systemTab: "Sistema",
    usersTab: "Usuarios",
    usersTitle: "Gestión de Usuarios",
    usersDescription:
      "Administra quién es Admin o Tesorero sin necesidad de un redeploy",
    usersEmptyState: "No hay usuarios registrados",
    exportTitle: "Exportar Datos en CSV",
    exportDescription:
      "Descarga todos los datos de la aplicación en formato CSV para respaldo y análisis",
    restoreTitle: "Restauración de Datos",
    restoreDescription:
      "Importa datos desde archivos CSV para restaurar información perdida",
    systemTitle: "Información del Sistema",
    systemDescription: "Información sobre la aplicación y configuraciones",
    appInfoTitle: "Información de la Aplicación",
    featuresTitle: "Características Disponibles",
    supportTitle: "Soporte Técnico",
    appLabel: "Aplicación",
    versionLabel: "Versión",
    environmentLabel: "Ambiente",

    // Export descriptions
    exportDescriptions: {
      income: "Exporta todas las contribuciones de mantenimiento y obras",
      otherIncome:
        "Exporta ingresos sin lote asociado (histórico previo a la app, ventas de controles, etc.)",
      expenses: "Exporta todos los gastos registrados por categoría y tipo",
      lots: "Exporta información de lotes con resúmenes de contribuciones",
    },

    // Import descriptions
    importDescriptions: {
      income: "Importa contribuciones desde un archivo CSV",
      expenses: "Importa gastos desde un archivo CSV",
      lots: "Importa información de lotes desde un archivo CSV",
    },

    // Format info
    formatInfo: {
      title: "Información sobre el formato",
      csvFormat:
        "Los archivos se descargan en formato CSV con codificación UTF-8",
      currencyFormat:
        "Los montos se muestran en pesos colombianos (COP) sin decimales",
      dateFormat: "Las fechas están en formato local colombiano",
      timestampFormat:
        "Los archivos incluyen nombres con fecha y hora de creación",
    },

    // Import info
    importInfo: {
      title: "Instrucciones para la importación",
      csvFormat:
        "Los archivos deben estar en formato CSV con codificación UTF-8",
      headerMatch:
        "Los encabezados deben coincidir exactamente con el formato de exportación",
      dateFormat: "Las fechas pueden estar en formato DD/MM/YYYY o YYYY-MM-DD",
      backupFirst: "Se recomienda hacer un respaldo antes de importar datos",
    },

    // Import warning
    importWarning: {
      title: "Advertencia Importante",
      message:
        "La importación creará nuevos registros o actualizará los existentes. Esta acción no se puede deshacer fácilmente.",
    },

    // Features
    features: [
      "Gestión de lotes y propietarios",
      "Registro de ingresos por contribuciones",
      "Control de gastos por categorías",
      "Exportación de datos en CSV",
      "Autenticación de administrador",
      "Importación de datos CSV",
    ],

    // Support message
    supportMessage:
      "Para reportar problemas o solicitar nuevas características, contacta al administrador del sistema.",
  },

  // Messages
  messages: {
    // Empty states
    noContributions: "No hay contribuciones registradas",
    noContributionsForLot: "No hay contribuciones registradas para este lote",
    noExpenses: "No hay gastos registrados",
    noOtherIncome: "No hay otros ingresos registrados",
    noLots: "No hay lotes",
    noResults: "No se encontraron resultados",

    // Instructions
    clickLotForDetail: "Haz clic en cualquier lote para ver su detalle",

    // Success
    created: "Creado exitosamente",
    updated: "Actualizado exitosamente",
    deleted: "Eliminado exitosamente",
    approvedSuccess: "Registro aprobado exitosamente",
    unapprovedSuccess: "Aprobación revertida exitosamente",
    noApprovalHistory: "Sin historial de validación",
    approvedFieldsLockedInfo:
      "Este registro ya fue aprobado por el tesorero. El monto, tipo y fecha no se pueden modificar; si necesitas corregirlos, pide al tesorero que lo desapruebe primero.",

    // Hints
    changeFilter: "Intenta cambiar el filtro de tipo de ingreso",
    selectLot: "Selecciona un lote para ver el resumen",
    tryChangingFilters: "Intenta cambiar tu búsqueda o filtros",

    // Options
    notDefined: "No definida",
    fundType: "Tipo de Fondo",
  },

  // Error messages
  errors: {
    // Loading
    loadingData: "Error cargando datos de la aplicación",
    loadingIncome: "Error cargando datos de ingresos",
    loadingExpenses: "Error cargando datos de gastos",
    loadingLots: "Error cargando datos de lotes",
    unknown: "Error desconocido",

    // Authorization
    noLotAssigned: "No tienes un lote asignado",
    contactAdmin: "Contacta al administrador para solicitar acceso a un lote",
    unauthorized: "No Autorizado",

    // Validation
    required: "Este campo es requerido",
    lotRequired: "El lote es requerido",
    typeRequired: "El tipo debe ser mantenimiento u obras",
    amountRequired: "El monto es requerido",
    amountPositive: "El monto debe ser mayor o igual a cero",
    dateRequired: "La fecha es requerida",
    dateValid: "Fecha válida es requerida",
    categoryRequired: "La categoría es requerida",
    ownerRequired: "El nombre del propietario es requerido",
    whatsappPhoneInvalid:
      "El teléfono debe contener solo dígitos (10-15 caracteres, incluye código de país)",
    lotNumberExists: "Ya existe un lote con ese número",
    missingFields: "Campos faltantes",
    stagesRequired: "Selecciona al menos una etapa",

    // Approval workflow errors
    treasurerAccessRequired:
      "Se requiere acceso de tesorero para realizar esta acción",
    cannotEditApprovedField:
      "No se puede modificar el monto, tipo o fecha de un registro ya aprobado",
    cannotDeleteApproved:
      "No se puede eliminar un registro aprobado. El tesorero debe desaprobarlo primero",

    // User management errors
    userEmailInvalid: "Ingresa un correo electrónico válido",
    userRoleRequired: "Selecciona un rol",
    userAlreadyExists: "Este correo ya está registrado como usuario",
    cannotRemoveSelf:
      "No puedes eliminar tu propio usuario. Pide a otro administrador que lo haga",
    cannotChangeOwnRole:
      "No puedes cambiar tu propio rol. Pide a otro administrador que lo haga",

    // Files
    googleRequiredForFiles:
      "Para subir o borrar archivos, entra a Plotify con Google.",

    // System
    database: "Error de base de datos",
    network: "Error de conexión",
    server: "Error del servidor",

    // Export errors
    export: {
      defaultError: "Error al exportar los datos",
      unexpectedError: "Error inesperado al exportar",
      incomes: "Error al exportar los ingresos",
      otherIncome: "Error al exportar otros ingresos",
      expenses: "Error al exportar los gastos",
      lots: "Error al exportar los lotes",
    },

    // Import errors
    import: {
      incomes: "Error al importar los ingresos",
      expenses: "Error al importar los gastos",
      lots: "Error al importar los lotes",
      processing: "Error al procesar los datos",
      csvFormat:
        "El archivo CSV debe tener al menos una fila de datos además del encabezado",
      headerMismatch:
        "El archivo CSV no tiene el formato correcto. Encabezados esperados: ",
      missingData: "Datos requeridos faltantes o inválidos",
      categoryRequired: "Categoría y monto son requeridos",
      fileRead: "Error al leer el archivo",
      fileType: "Por favor selecciona un archivo CSV válido",
      unexpected: "Error inesperado al importar el archivo",
    },

    // Access errors
    access: {
      title: "Error de Acceso",
      noPermission: "No tienes permisos para acceder a esta página",
    },
    authRequired: "Debes iniciar sesión para ver esta página",
  },

  // Confirmation dialogs
  confirmations: {
    // Delete confirmations (all use same title)
    deleteTitle: "Confirmar Eliminación",
    deleteLot:
      "¿Estás seguro de que quieres eliminar el lote? Esta acción no se puede deshacer.",
    deleteExpense:
      "¿Estás seguro de que quieres eliminar el gasto? Esta acción no se puede deshacer.",
    deleteContribution:
      "¿Estás seguro de que quieres eliminar la contribución? Esta acción no se puede deshacer.",
    deleteOtherIncome:
      "¿Estás seguro de que quieres eliminar este ingreso? Esta acción no se puede deshacer.",

    // Generic
    unsavedChanges:
      "Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?",
    confirmAction: "¿Estás seguro de que quieres realizar esta acción?",

    // Approval workflow
    approveTitle: "Aprobar registro",
    approveMessage:
      "¿Confirmas que esta transacción existió y está correcta? Puedes dejar una nota opcional.",
    unapproveTitle: "Desaprobar registro",
    unapproveMessage:
      "¿Confirmas que quieres revertir la aprobación? El registro volverá a quedar pendiente y podrá editarse o eliminarse.",
    deleteUser:
      "¿Estás seguro de que quieres eliminar este usuario? Perderá el acceso asociado a su rol.",
  },

  // WhatsApp report
  whatsapp: {
    copyReport: "Copiar Informe WhatsApp",
    copied: "¡Copiado!",
    copyError: "Error al copiar",
    reportTitle: "📊 *INFORME PARCELA JALISCO*",
    reportDate: "📅 Fecha:",
    reportSeparator: "─────────────────────",
    reportLots: "🏘️ *ESTADO POR LOTE*",
    reportDebtorsList: "📋 *LISTA DE DEUDORES*",
    reportDebtorsMotivation:
      "_Su pago oportuno contribuye a la valorización y el bienestar de nuestra Parcela. ¡Gracias por su compromiso!_",
    lotPrefix: "🏡 *Lote",
    ownerPrefix: "👤",
    contributedLabel: "💵 Aportado:",
    owedLabel: "🔴 Debe:",
    currentLabel: "✅ _Al día_",
    summaryTitle: "📋 *RESUMEN GENERAL*",
    summaryTotalLots: "Total lotes:",
    summaryOverdue: "En mora:",
    summaryCurrent: "Al día:",
    summaryDebt: "Cartera total:",
    summaryCashBalance: "💰 Saldo de caja:",
    summaryFooter: "_Generado desde Parcela Jalisco_",
    // Lot-specific report
    lotReportCopy: "Copiar Resumen del Lote",
    lotReportTitle: "📊 *ESTADO DE CUENTA*",
    lotReportLotPrefix: "🏡 *Lote",
    lotReportInitialBalance: "📋 *Saldo inicial (obras):*",
    lotReportMaintenance: "🔧 *MANTENIMIENTO*",
    lotReportWorks: "🏗️ *OBRAS*",
    lotReportTotalQuota: "  Total cuotas:",
    lotReportPaid: "  💵 Pagado:",
    lotReportOwed: "  🔴 Debe:",
    lotReportTotalOwed: "💰 *Total adeudado:*",
    lotReportCurrentStatus: "✅ *Al día*",
    lotReportDate: "📅",
    lotReportQuotaPaid: "✅",
    lotReportQuotaOwed: "🔴",
    lotReportQuotaPartial: "⚠️",
    // Payments section
    lotReportPayments: "💸 *PAGOS REALIZADOS*",
    lotReportNoPayments: "Sin pagos registrados",
    lotReportCurrentYearOnly: "Solo año actual",
    lotReportPaymentTypeMaintenance: "Mant.",
    lotReportPaymentTypeWorks: "Obras",
    lotReportPaymentTypeOthers: "Otros",
  },

  // Date and time
  months: [
    "ENE",
    "FEB",
    "MAR",
    "ABR",
    "MAY",
    "JUN",
    "JUL",
    "AGO",
    "SEP",
    "OCT",
    "NOV",
    "DIC",
  ],

  // Third-party funds receipt (DIAN evidence, exógena format 1647)
  receivingAccounts: {
    tab: "Cuentas receptoras",
    showReceipts: "Ver recibos",
    hideReceipts: "Ocultar recibos",
    noAccountReceipts: "Esta cuenta aún no tiene recibos",
    viewInReceipts: "Ver en Recibos DIAN",
    title: "Cuentas receptoras",
    description:
      "Cuentas bancarias donde se reciben los aportes de terceros. Solo las activas aparecen al registrar un ingreso.",
    emptyState: "No hay cuentas receptoras registradas",
    bankName: "Banco",
    accountType: "Tipo de cuenta",
    accountLast4: "Últimos 4 dígitos",
    breBKeyType: "Tipo de llave Bre-B",
    breBKey: "Llave Bre-B",
    noBreBKey: "Sin llave",
    breBKeyPlaceholder: "@llave, celular, correo o documento",
    breBKeyTypes: {
      phone: "Celular",
      email: "Correo",
      document: "Documento",
      alphanumeric: "Alfanumérica (@)",
      merchant: "Código de comercio",
    },
    holderName: "Titular",
    holderDocType: "Tipo de documento del titular",
    holderDocNumber: "Documento del titular",
    active: "Activa",
    inactive: "Inactiva",
    accountTypes: {
      savings: "Ahorros",
      checking: "Corriente",
    },
    add: "Agregar cuenta",
    totalReceived: "Total recibido",
    contributionsLabel: "ingresos",
    grandTotal: "Total recibido en todas las cuentas",
    editTitle: "Editar cuenta receptora",
    activate: "Activar",
    deactivate: "Desactivar",
    deleteConfirm:
      "¿Eliminar esta cuenta receptora? Solo se puede eliminar si ningún ingreso la usa.",
    errors: {
      bankNameRequired: "El banco es obligatorio",
      holderNameRequired: "El nombre del titular es obligatorio",
      holderDocTypeRequired: "Seleccione el tipo de documento del titular",
      holderDocNumberInvalid:
        "Número de documento del titular no válido para el tipo seleccionado",
      accountTypeRequired: "Seleccione el tipo de cuenta",
      accountLast4Invalid: "Ingrese exactamente 4 dígitos",
      last4OrKeyRequired:
        "Ingrese los últimos 4 dígitos de la cuenta o una llave Bre-B",
      breBKeyTypeRequired: "Seleccione el tipo de llave Bre-B",
      breBKeyInvalid: "Llave Bre-B no válida para el tipo seleccionado",
      inUse:
        "La cuenta tiene ingresos asociados; desactívela en lugar de eliminarla",
    },
  },
  thirdPartyReceipt: {
    navTitle: "Recibos DIAN",
    pageTitle: "Recibos de dineros de terceros",
    pageSubtitle:
      "Evidencia de cada aporte para la DIAN (exógena, formato 1647)",
    sectionTitle: "Recibo de dineros de terceros (DIAN)",
    payerSection: "Tercero (aportante)",
    payerSectionHint:
      "Se precargan desde el lote. Al guardar se actualizan también en el lote.",
    payerPendingOption: "Dejar el tercero pendiente",
    payerPendingHint:
      "El aporte se guarda sin tercero ni número de recibo. El recibo se genera cuando edites el aporte y completes estos datos.",
    payerPending: "Tercero pendiente",
    payerPendingCount: (count: number) =>
      count === 1
        ? "1 aporte con tercero pendiente"
        : `${count} aportes con tercero pendiente`,
    payerPendingNotice: "Sin esos datos no tienen recibo DIAN.",
    payerPendingShow: "Ver pendientes",
    payerPendingShowAll: "Ver todos los aportes",
    lotPayerHint:
      "Tercero que suele hacer los aportes de este lote (puede ser distinto del propietario). Se usa para precargar el recibo DIAN.",
    bankSection: "Forma de pago",
    destinationSection: "Destino autorizado",
    // Field labels
    docType: "Tipo de documento",
    docNumber: "Número de documento",
    payerName: "Nombre o razón social",
    address: "Dirección",
    municipality: "Municipio",
    phone: "Teléfono",
    email: "Correo",
    paymentMethod: "Medio",
    paymentReference: "Referencia en el recibo",
    receivingBank: "Banco receptor",
    accountLast4: "Últimos 4 dígitos de la cuenta",
    receivingAccount: "Cuenta receptora",
    cashReceiver: "Recibido por (titular)",
    selectReceivingAccount: "Seleccione la cuenta",
    transferChannel: "Tipo de transferencia",
    noActiveAccounts:
      "No hay cuentas receptoras activas. Créelas en Administración → Cuentas receptoras.",
    workLocation: "Lugar de la obra",
    workDescription: "Trabajos de mantenimiento",
    receiptNumber: "N.º recibo",
    receiptStatus: "Estado del recibo",
    signedReceipt: "Recibo firmado",
    // Options
    docTypes: {
      CC: "C.C.",
      NIT: "NIT",
      CE: "C.E.",
      PASSPORT: "Pasaporte",
    },
    paymentMethods: {
      transfer: "Transferencia",
      cash: "Efectivo",
    },
    transferChannels: {
      bank_transfer: "Transferencia bancaria",
      bre_b: "Bre-B (llave)",
    },
    statuses: {
      registered: "Registrado",
      receipt_sent: "Recibo enviado",
      signed: "Firmado",
    },
    // Filters and summary
    allStatuses: "Todos los estados",
    allAccounts: "Todas las cuentas",
    dateFrom: "Desde",
    dateTo: "Hasta",
    totalCollected: "Total recaudado en el rango",
    receiptsCount: "Recibos",
    noReceipts: "No hay recibos para los filtros seleccionados",
    // Actions
    shareReceipt: "Descargar / compartir recibo",
    uploadSigned: "Subir recibo firmado",
    viewSigned: "Ver recibo firmado",
    uploadSignedTitle: "Cargar recibo firmado",
    uploadSignedHint:
      "Foto o PDF del recibo firmado por el aportante. Al cargarlo el aporte queda en estado «Firmado».",
    exportCsv: "Exportar CSV",
    shareText: "Recibo de dineros de terceros",
    // Errors
    errors: {
      docTypeRequired: "Seleccione el tipo de documento",
      docNumberInvalid:
        "Número de documento no válido para el tipo seleccionado",
      payerNameRequired: "El nombre o razón social es obligatorio",
      addressRequired: "La dirección es obligatoria",
      municipalityRequired: "El municipio es obligatorio",
      phoneInvalid: "Teléfono no válido (solo dígitos, 7 a 15)",
      emailInvalid: "Correo no válido",
      paymentMethodRequired: "Seleccione el medio de pago",
      receivingBankRequired:
        "El banco receptor es obligatorio para transferencias",
      receivingAccountRequired:
        "Seleccione la cuenta receptora o el titular que recibe",
      transferChannelRequired:
        "Seleccione si fue transferencia bancaria o Bre-B",
      accountWithoutBreBKey:
        "La cuenta seleccionada no tiene llave Bre-B registrada",
      accountWithoutNumber:
        "La cuenta seleccionada no tiene los últimos 4 dígitos registrados",
      receivingAccountInactive:
        "La cuenta receptora seleccionada no existe o está inactiva",
      accountLast4Invalid: "Ingrese exactamente 4 dígitos",
      receiptNotFound: "El aporte no tiene recibo de terceros",
      fileRequired: "Seleccione un archivo",
      shareFailed: "No se pudo generar el recibo",
      dateRangeInvalid: "La fecha inicial debe ser anterior a la final",
    },
    // PDF content (fixed text from the signed template)
    pdf: {
      title: "RECIBO DE DINEROS DE TERCEROS N.º",
      subtitle: "Recursos de terceros para obras de mantenimiento",
      municipality: "Municipio",
      receptionDate: "Fecha de recepción",
      section1: "01 APORTANTE (QUIEN PAGA)",
      section2: "02 RECEPTOR (TITULAR DE LA CUENTA)",
      section3: "03 VALOR RECIBIDO Y DESTINO AUTORIZADO",
      section4: "04 CONSTANCIA DE RECIBO Y ADMINISTRACIÓN",
      payerName: "Nombre o razón social",
      holderName: "Nombre",
      docType: "Tipo de documento",
      docNumber: "Número",
      lot: "Casa o lote (si aplica)",
      address: "Dirección",
      phone: "Teléfono",
      email: "Correo",
      amount: "Valor en pesos colombianos (COP) $",
      amountInWords: "Valor en letras",
      method: "Medio",
      reference: "Referencia",
      bank: "Banco receptor",
      last4: "Últimos 4 dígitos de la cuenta",
      breBKey: "Llave Bre-B",
      breBChannel: "Bre-B",
      workLocation: "Lugar de la obra",
      workDescription: "Trabajos de mantenimiento",
      receiverSignatureCaption: "Firma de quien recibe",
      payerSignatureTitle: "FIRMA DEL APORTANTE",
      payerSignatureCaption: "Nombre e identificación indicados arriba",
      // Fixed legal text, identical to the signed template
      // {name} and {id} come from the holder of the receiving account
      constancyParagraph1:
        "Yo, {name}, identificado con {id}, dejo constancia de que recibí el valor indicado, en efectivo o en mi cuenta bancaria personal según el medio de pago señalado, entregado por el aportante para administrar por cuenta de terceros y destinar exclusivamente a las obras descritas en este recibo.",
      constancyParagraph2:
        "Estos recursos pertenecen a terceros. No corresponden a honorarios ni a un pago por mis servicios. Me comprometo a conservar los comprobantes, rendir cuentas de los gastos y dar al saldo restante el destino que los aportantes autoricen por escrito.",
    },
  },
};

// Type definitions for better TypeScript support
export type TranslationKeys = typeof translations;
