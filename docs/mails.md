# Los mails de las cuentas

La app manda dos: el código para confirmar una cuenta nueva y el código para
cambiar la contraseña. Los manda Supabase, y hay que configurarlo una vez.

Sin eso, el correo que trae Supabase solo le escribe a quienes son parte del
proyecto, y manda como máximo 2 por hora.

## 1. Un servicio que mande los mails

Sirve cualquiera que dé datos SMTP. Con Brevo son gratis hasta 300 por día:

1. Crear la cuenta en [brevo.com](https://www.brevo.com/free-smtp-server).
2. Verificar el remitente: la dirección que va a ver quien reciba el mail. Lo
   mejor es un dominio propio, como `hola@…`: desde un Gmail, Brevo cambia el
   remitente por uno genérico y es más fácil que caiga en no deseado.
3. En **SMTP & API**, crear una clave SMTP.

## 2. Conectarlo con Supabase

En el proyecto, **Authentication > Emails > SMTP Settings**, activar el SMTP
propio y completar:

| Campo | Valor |
| --- | --- |
| Remitente | La dirección verificada, y `ChePrecio` como nombre |
| Servidor | `smtp-relay.brevo.com` |
| Puerto | `587` |
| Usuario y clave | Los que muestra Brevo en **SMTP & API** |

Al activarlo, el máximo pasa a 30 mails por hora. Se sube en **Authentication >
Rate Limits**.

## 3. Los textos

En **Authentication > Emails > Templates**, pegar en cada una el archivo entero:

| Plantilla | Asunto | Archivo |
| --- | --- | --- |
| Confirm sign up | `Tu código para ChePrecio` | [confirmar-cuenta.html](mails/confirmar-cuenta.html) |
| Reset password | `Tu código para cambiar la contraseña` | [recuperar-clave.html](mails/recuperar-clave.html) |

Va después del paso 2: en los proyectos gratis nuevos, Supabase no deja cambiar
los textos sin un SMTP propio.

Llevan un código y no un enlace a propósito: algunos correos abren los enlaces
solos para revisarlos, y el enlace llega usado. Además, el código sirve igual en
el teléfono y en la compu.

## 4. Probarlo

Crear una cuenta en la app con un mail que no sea del proyecto, escribir el
código y después usar **Me olvidé la contraseña**.
