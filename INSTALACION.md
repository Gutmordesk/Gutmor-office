# GUTMORDESK — Guía de instalación
## Firebase + Vercel (gratis, sincronización en tiempo real)

---

## PASO 1 — Crear proyecto en Firebase

1. Ve a https://console.firebase.google.com
2. Haz clic en **"Crear un proyecto"**
3. Nombre: `gutmordesk` (o el que prefieras)
4. Desactiva Google Analytics (no es necesario) → **Crear proyecto**

---

## PASO 2 — Registrar la app web en Firebase

1. En tu proyecto Firebase, haz clic en el ícono **`</>`** (Web)
2. Nombre de la app: `gutmordesk-web`
3. **NO** actives Firebase Hosting (usaremos Vercel)
4. Haz clic en **"Registrar app"**
5. Verás un bloque de código como este — **cópialo**:

```js
const firebaseConfig = {
  apiKey:            "AIza...",
  authDomain:        "gutmordesk.firebaseapp.com",
  projectId:         "gutmordesk",
  storageBucket:     "gutmordesk.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123456789:web:abc123"
};
```

---

## PASO 3 — Crear base de datos Firestore

1. En Firebase Console → menú izquierdo → **Build → Firestore Database**
2. Haz clic en **"Crear base de datos"**
3. Selecciona **"Iniciar en modo de prueba"** → Siguiente
4. Elige la región **`us-central`** (o la más cercana) → **Habilitar**

---

## PASO 4 — Pegar tu configuración en el código

1. Abre el archivo `src/firebase.js`
2. Busca la sección marcada con `▼▼▼ PEGA AQUÍ TU CONFIGURACIÓN DE FIREBASE ▼▼▼`
3. Reemplaza los valores con los que copiaste en el Paso 2

---

## PASO 5 — Publicar en Vercel

1. Ve a https://github.com → Crea una cuenta (si no tienes)
2. Crea un **nuevo repositorio** llamado `gutmordesk` (público)
3. Sube todos los archivos de esta carpeta al repositorio
   - Puedes usar GitHub Desktop (https://desktop.github.com) si prefieres interfaz gráfica
   - O con comandos en terminal:
     ```bash
     cd gutmordesk
     git init
     git add .
     git commit -m "GUTMORDESK inicial"
     git branch -M main
     git remote add origin https://github.com/TU_USUARIO/gutmordesk.git
     git push -u origin main
     ```

4. Ve a https://vercel.com → Regístrate con tu cuenta de GitHub
5. Haz clic en **"Add New Project"**
6. Selecciona el repositorio `gutmordesk`
7. Haz clic en **"Deploy"**
8. En ~2 minutos tendrás tu URL: `gutmordesk.vercel.app`

---

## PASO 6 — Compartir con el equipo

Comparte la URL con todos los usuarios de tu despacho.
Cada quien entra desde su navegador, selecciona su perfil y trabaja.
Los cambios se sincronizan en tiempo real para todos.

---

## Seguridad adicional (opcional, recomendado después de 30 días)

Las reglas de Firestore en modo de prueba expiran después de 30 días.
Antes de que expire, ve a Firebase Console → Firestore → Reglas,
y reemplaza el contenido con:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

Esto mantiene el acceso abierto dentro de tu equipo.
Para mayor seguridad en el futuro, se puede agregar autenticación.

---

## ¿Necesitas ayuda?

Escríbele a Claude con cualquier duda sobre los pasos.
