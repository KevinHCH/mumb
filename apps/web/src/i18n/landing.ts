export type Lang = "en" | "es";

/** The install command shown on the landing. Change it here only. */
export const INSTALL_COMMAND = "curl -fsSL https://mumb.sh/install.sh | bash && mumb";

export const landing = {
  en: {
    meta: {
      title: "Mumb · Speak without being heard",
      description:
        "Mumb turns your phone into a private whisper microphone for your computer. Audio is encrypted on the phone, transcribed locally with whisper.cpp and pasted at your cursor.",
    },
    nav: {
      label: "Sections",
      start: "Start",
      how: "How it works",
      measurements: "Measurements",
      privacy: "What runs where",
      plans: "Plans",
      openApp: "Open the app",
      signIn: "Sign in",
      account: "Account",
      language: "Language",
      theme: "Switch between light and dark",
    },
    cue: { stby: "Stby", go: "Go" },
    hero: {
      line1: "Speak without",
      line2: "being\u00a0heard.",
      sub: "Hold your phone close and whisper into the mic. See your words in the browser, or pair your computer to paste them straight into Codex, Slack or any other app. Your earbuds keep playing music.",
      tryDemo: "Try a whisper",
      demoLimit: "5 free dictations a day. No sign-up.",
      commandLabel: "Installs Bun, whisper.cpp, the quantized model, and prints a pairing QR",
      promptLabel: "Terminal (macOS / Linux)",
      promptText: INSTALL_COMMAND,
      copy: "Copy command",
      copied: "Copied",
      copyFallback: "Press Cmd+C or Ctrl+C to copy.",
      then: "Scan the QR code with your phone to pair it.",
      exampleLabel: "Example, at the cursor",
      examples: [
        "hey, running five minutes late, grabbing a coffee on the way",
        "summarize this document into three short bullet points for the team",
        "sounds good, let's move the meeting to Thursday morning",
        "draft a quick reply saying we can send the updated version today",
      ],
    },
    how: {
      title: ["Set it up\u00a0once.", "Then just\u00a0whisper."],
      steps: [
        {
          title: "Run mumb on your computer",
          body: "It starts a background daemon with no window and no Dock icon, and prints a QR code in the terminal.",
        },
        {
          title: "Scan the QR with your phone",
          body: "Your phone and your computer exchange keys (ECDH P-256). From then on, audio is encrypted with AES-256-GCM before it leaves the phone.",
        },
        {
          title: "Hold and whisper",
          body: "Hold the phone about 3 cm from your mouth and keep the button pressed, like a voice note. Release, and the text is pasted at your cursor, with Enter if you want it.",
        },
      ],
    },
    measurements: {
      title: ["Earbuds are for\u00a0listening.", "The phone is for\u00a0whispering."],
      body: "In call mode, Bluetooth earbuds switch to a narrow band and their noise gate cuts quiet speech. The phone's own microphone, held close, keeps the whisper.",
      caption: "Whisper signal-to-noise ratio from our own recordings. Higher is clearer.",
      gated: "Gated",
      rows: [
        { label: "Bluetooth earbuds (call mode, noise gate)", value: null, note: "−120 dB" },
        { label: "3.5 mm inline mic", value: 1.4 },
        { label: "MacBook Pro mic array", value: 17.8 },
        { label: "Phone mic with Mumb whisper DSP", value: 29.9, highlight: true },
      ],
    },
    privacy: {
      title: ["In local mode, your audio stays on your\u00a0devices."],
      rows: [
        {
          term: "Phone",
          text: "Records raw audio with the browser's noise suppression turned off, so whispers are not gated, then encrypts it.",
        },
        {
          term: "Network",
          text: "Goes direct over your LAN or Tailscale. On café Wi-Fi or 4G it passes through a relay that only sees encrypted frames.",
        },
        {
          term: "Computer",
          text: "Decrypts, filters for whispered speech (180 Hz high-pass, 1.2 to 5.5 kHz lift), transcribes with whisper.cpp on Metal in about 0.3 s, and pastes at the cursor. Your clipboard is restored afterwards.",
        },
        {
          term: "Optional",
          text: "A local Qwen2.5 1.5B model removes filler words. Auto Enter sends the line for you.",
        },
      ],
    },
    plans: {
      title: ["Free on your own\u00a0machine.", "Pro in the\u00a0cloud."],
      free: {
        name: "Local",
        price: "$0",
        period: "/ forever",
        status: "Available now",
        items: [
          "Unlimited local transcription with whisper.cpp on Metal",
          "Whisper DSP and optional local AI cleanup",
          "Direct LAN, Tailscale, or blind E2EE relay",
          "5 min/month free cloud dictation with an account",
        ],
        cta: "Install locally",
      },
      pro: {
        name: "Pro",
        price: "$7",
        period: "/ mo",
        status: "Cloud",
        available: "Available now",
        items: [
          "10 hours of cloud dictation per month, up to 2 minutes per clip",
          "No local models needed: works on older laptops and any phone",
          "Optional AI cleanup for filler words and punctuation in English and Spanish",
          "Private by default: we never store your audio or transcripts",
        ],
        demo: "Try 5 dictations a day in your browser. Each clip can be up to 30 seconds.",
        cta: "Start Pro",
      },
    },
    close: {
      title: "Your next prompt can be a\u00a0whisper.",
      openApp: "Open the app on your phone",
    },
    footer: {
      tagline: "Private whisper dictation from your phone to your cursor.",
    },
  },
  es: {
    meta: {
      title: "Mumb · Habla sin que te oigan",
      description:
        "Mumb convierte tu móvil en un micrófono privado para susurrar a tu ordenador. El audio se cifra en el móvil, se transcribe en local con whisper.cpp y se pega en tu cursor.",
    },
    nav: {
      label: "Secciones",
      start: "Inicio",
      how: "Cómo funciona",
      measurements: "Mediciones",
      privacy: "Qué corre dónde",
      plans: "Planes",
      openApp: "Abrir la app",
      signIn: "Iniciar sesión",
      account: "Cuenta",
      language: "Idioma",
      theme: "Cambiar entre claro y oscuro",
    },
    cue: { stby: "Prev", go: "Va" },
    hero: {
      line1: "Habla sin que",
      line2: "te\u00a0oigan.",
      sub: "Acerca el móvil a la boca y susurra al micrófono. Lee el texto en el navegador o empareja tu ordenador para pegarlo en Codex, Slack o cualquier otra app. La música sigue sonando en tus auriculares.",
      tryDemo: "Prueba a susurrar",
      demoLimit: "5 dictados gratis al día. Sin registro.",
      commandLabel: "Instala Bun, whisper.cpp, el modelo cuantizado y muestra un QR",
      promptLabel: "Terminal (macOS / Linux)",
      promptText: INSTALL_COMMAND,
      copy: "Copiar comando",
      copied: "Copiado",
      copyFallback: "Pulsa Cmd+C o Ctrl+C para copiar.",
      then: "Escanea el código QR con el móvil para emparejarlo.",
      exampleLabel: "Ejemplo, en el cursor",
      examples: [
        "oye, llego cinco minutos tarde, voy pillando un café de camino",
        "resume este documento en tres puntos breves para el equipo",
        "me parece bien, movemos la reunión al jueves por la mañana",
        "redacta una respuesta rápida diciendo que hoy enviamos la versión nueva",
      ],
    },
    how: {
      title: ["Se configura una\u00a0vez.", "Después, solo\u00a0susurra."],
      steps: [
        {
          title: "Ejecuta mumb en tu ordenador",
          body: "Arranca un servicio en segundo plano, sin ventana ni icono en el Dock, y muestra un código QR en la terminal.",
        },
        {
          title: "Escanea el QR con el móvil",
          body: "El móvil y el ordenador intercambian claves (ECDH P-256). A partir de ahí, el audio se cifra con AES-256-GCM antes de salir del móvil.",
        },
        {
          title: "Mantén y susurra",
          body: "Acerca el móvil a unos 3 cm de la boca y mantén el botón, como una nota de voz. Al soltar, el texto se pega en tu cursor, con Enter si lo quieres.",
        },
      ],
    },
    measurements: {
      title: ["Los auriculares son para\u00a0escuchar.", "El móvil, para\u00a0susurrar."],
      body: "En modo llamada, los auriculares Bluetooth pasan a una banda estrecha y su puerta de ruido corta la voz baja. El micrófono del propio móvil, cerca de la boca, conserva el susurro.",
      caption: "Relación señal/ruido de un susurro en nuestras propias grabaciones. Más alto es más claro.",
      gated: "Cortado",
      rows: [
        { label: "Auriculares Bluetooth (modo llamada, puerta de ruido)", value: null, note: "−120 dB" },
        { label: "Micro de cable de 3,5 mm", value: 1.4 },
        { label: "Micrófonos del MacBook Pro", value: 17.8 },
        { label: "Micro del móvil con el DSP de Mumb", value: 29.9, highlight: true },
      ],
    },
    privacy: {
      title: ["En modo local, el audio se queda en tus\u00a0dispositivos."],
      rows: [
        {
          term: "Móvil",
          text: "Graba el audio en bruto con la supresión de ruido del navegador desactivada, para que no se corten los susurros, y lo cifra.",
        },
        {
          term: "Red",
          text: "Va directo por tu red local o Tailscale. En el Wi-Fi de un café o con 4G pasa por un relay que solo ve tramas cifradas.",
        },
        {
          term: "Ordenador",
          text: "Descifra, filtra para voz susurrada (paso alto a 180 Hz, realce de 1,2 a 5,5 kHz), transcribe con whisper.cpp en Metal en unos 0,3 s y pega en el cursor. Después restaura tu portapapeles.",
        },
        {
          term: "Opcional",
          text: "Un modelo local Qwen2.5 1.5B quita las muletillas. Enter automático envía la línea por ti.",
        },
      ],
    },
    plans: {
      title: ["Gratis en tu propio\u00a0equipo.", "Pro en la\u00a0nube."],
      free: {
        name: "Local",
        price: "0 $",
        period: "/ para siempre",
        status: "Disponible",
        items: [
          "Transcripción local ilimitada con whisper.cpp en Metal",
          "DSP para susurros y limpieza IA local opcional",
          "Conexión directa por LAN, Tailscale o relay E2EE ciego",
          "5 min/mes gratis de dictado en la nube con cuenta",
        ],
        cta: "Instalar en local",
      },
      pro: {
        name: "Pro",
        price: "7 $",
        period: "/ mes",
        status: "Nube",
        available: "Disponible",
        items: [
          "10 horas de dictado en la nube al mes, hasta 2 minutos por grabación",
          "Sin instalar modelos locales: funciona en portátiles antiguos y cualquier móvil",
          "Limpieza opcional con IA para quitar muletillas y puntuar en inglés y español",
          "Privado por defecto: nunca guardamos tu audio ni tus transcripciones",
        ],
        demo: "Prueba 5 dictados al día en el navegador. Cada grabación puede durar hasta 30 segundos.",
        cta: "Pasar a Pro",
      },
    },
    close: {
      title: "Tu próximo prompt puede ser un\u00a0susurro.",
      openApp: "Abre la app en el móvil",
    },
    footer: {
      tagline: "Dictado privado por susurros, del móvil a tu cursor.",
    },
  },
} as const;
