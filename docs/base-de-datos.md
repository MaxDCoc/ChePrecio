# Base de datos de ChePrecio

PostgreSQL. Los precios van en centavos (`$1.500,50` es `150050`) y las fechas, en hora argentina.

## Qué hay en cada tabla

| Tabla | Qué guarda |
| --- | --- |
| `products` | Un producto: nombre, marca, categoría, modelo, foto y contenido (500 `g`, 1500 `ml`). `sepa_name` es cómo lo llama el SEPA, si es distinto |
| `product_codes` | Sus códigos. Con `chain_id` vacío es un código de barras universal; si no, vale solo en esa cadena |
| `brands`, `categories` | Marcas y categorías. `categories.kind` dice si se consume (`consumable`) o dura (`durable`) |
| `chains`, `stores` | Cadenas y sucursales con su ubicación. Las tiendas online tienen `is_online`; las que entregan en una sola zona, también el centro y `delivery_km` |
| `store_groups` | Sucursales de una cadena que tienen el mismo precio en un producto. Evita guardar lo mismo miles de veces |
| `branch_shortages` | Productos que Jumbo, Disco, Vea, Carrefour y Changomas informan en una sucursal, pero que su propia web dice que ahí no hay. Se revisa una vez por día y esos precios no se muestran |
| `prices` | El precio de un producto en un grupo de sucursales. Vigente si `valid_to` está vacío; si no, es historial (3 días). Lo viejo se borra antes de cada carga, para que lo nuevo ocupe ese lugar. El índice `prices_current` trae el precio adentro, para que buscar no lea toda la tabla |
| `current_prices` | Vista con los precios vigentes, lista para usar (ver abajo) |
| `product_summaries` | En cuántos lugares se vende cada producto, desde qué precio y cuál es el normal. Se calcula al final de cada carga, para que buscar sea instantáneo |
| `deals` | Lo que está rebajado de verdad en cada grupo de sucursales. Se calcula al final de cada carga, para el inicio de la app |
| `promotions` | Promos de medios de pago. `promotion_chains` y `promotion_payment_methods` dicen dónde y con qué; `audience`, para quién, si no alcanza con tener la tarjeta ("jubilados") |
| `payment_methods` | Bancos, tarjetas y billeteras |
| `lifespans` | Años de vida útil por categoría y, a veces, por marca |
| `durability_scores` | Puntaje oficial de durabilidad de Francia, de 0 a 10, por modelo de televisor y lavarropas |
| `failures` | Cuántos aparatos rotos llegaron a un taller y cuántos se pudieron arreglar, por categoría y marca |
| `sources`, `import_runs` | De dónde salió cada dato y cómo terminó cada carga |
| `users`, `user_settings` | Quien se hizo una cuenta, y lo que guardó en ella: tarjetas, preferencias, favoritos y lista. El mail queda solo en Supabase Auth, y la ubicación no se guarda |
| `owned_items` | Lo que cada uno contó que tiene o tuvo, y cuánto le duró |
| `scans` | Las fotos que se reconocieron, para respetar el máximo por día. La foto no se guarda |
| `user_payment_methods`, `item_checks` | Todavía no se usan |

### `current_prices`

- `final_cents`: lo que paga cualquiera que compra **una** unidad. Ya tiene los descuentos simples.
- `offer_cents` y `offer_text`: ofertas con condición ("2do al 50%", "Llevando 3"). Hay que mostrarlas con su texto, no como el precio.
- `list_cents`: el precio de lista, para mostrar tachado.

### Reglas para no mostrar disparates

- Vea, Disco y Jumbo mandan al SEPA solo el precio de lista: las columnas de promociones llegan vacías. Sus ofertas salen de sus tiendas online.
- Lo que cuenta la gente sobre cuánto le duró algo se muestra recién con cinco personas, y cada una pesa lo mismo aunque haya cargado varias cosas.
- De una sucursal hay que mostrar la dirección. El nombre que manda el SEPA es interno y confunde: "454 - PARQUE CHACABUCO" queda en Sarmiento 814, en el centro. Para saber dónde está, valen `lat` y `lng`: la provincia de algunas sucursales viene mal.
- Las tiendas a veces publican precios mal cargados. El backend ignora los que están a menos del 25% de lo normal para ese producto (`product_summaries.usual_cents`). Al comparar por kilo o por litro hace lo mismo con la categoría: así no gana una caja de 20 cargada con el precio de un paquete.
- Una oferta se mide contra lo más bajo entre el precio de lista y lo que el producto sale normalmente (`deals.was_cents`): así no cuenta un "antes" inflado. Tiene que bajar 25% y mil pesos o más, y no pedir nada a cambio. "2do al 50%" no entra.
- La vida útil es un promedio, salvo que `isBrandData` diga que es de la marca. Hay que aclararlo en pantalla, con la fuente. Sin datos de la marca no se dice que un producto conviene: solo que es barato.
- Donde ningún estudio midió nada se usa una tabla por tipo de producto (`reference-years.ts`), y la comparación lo marca con `isReference`. Es una estimación igual para todas las marcas: sirve para mostrar cuánto sale por año, no para decir cuál conviene.
- `isEstimate` avisa que los años de esa marca no los midió ningún estudio: salen de la edad a la que se la lleva a arreglar (Open Repair). Se usa solo en aparatos chicos. En aspiradoras, donde se puede comprobar contra PROMPT, el error baja de 24% a 17%; en celulares sube, y por eso la electrónica queda afuera.
- Frávega muestra en su catálogo cosas que ya no vende. La carga revisa cada una con un carrito de prueba (`stock.ts`), que no compra ni reserva nada.
- Los años de dos marcas solo se comparan si salen del mismo estudio. Si hay datos por marca, las que no tienen usan el promedio de ese estudio, no el de otro: si no, un celular de marca desconocida (5,1 años según la ONU) le ganaría a un Samsung (3,9 según PROMPT).
- Lo que dura se compara entre tamaños parecidos: un televisor de 32" siempre sale menos por año que uno de 65". El tamaño se lee del nombre (`sizes.ts`). Ahí también se separa lo que es otro aparato: un lavarropas semiautomático de uno automático, un caloventor de un calefactor a gas, una aspiradora robot de una común.
- `durability_score` es un puntaje de 0 a 10, no años. Es el promedio de los modelos que esa marca vende en Francia, que no siempre son los de acá. Tampoco se comparan televisores con lavarropas: cada producto se puntúa con sus propias reglas.
- Si `category_is_estimated` es verdadero, la categoría no la dijo ninguna tienda: se dedujo del nombre, y 1 de cada 10 está mal. Hay que aclararlo en pantalla. Muchos de esos productos tienen además un precio viejo que la cadena nunca actualizó: por eso "¿Cuál me conviene?" ignora los que cuestan menos del 25% de lo normal en su categoría.

## Cómo se consulta

Lo resuelve el backend, en `backend/src/catalog`. Las consultas están en `catalog.queries.ts` y se prueban en `backend/test/catalog.db-spec.ts`. Las que llevan 🔑 necesitan una cuenta; las demás, no.

| Ruta | Qué contesta |
| --- | --- |
| `GET /api/products?search=yerba` | Productos por nombre. Primero los que empiezan así y se venden en más lugares |
| `GET /api/products/barcode/7790387013627` | El producto de ese código de barras |
| `GET /api/products/918` | Un producto |
| `GET /api/products/918/experience` | Cuánto le duró a la gente, por marca |
| `POST /api/products/photo` 🔑 | Qué producto es el de una foto. Lo mira Claude, con un máximo por persona y otro entre todos |
| `GET /api/products/918/offers?lat=-34.6&lng=-58.4&km=5` | **¿Dónde está más barato?** Sucursales a esa distancia, tiendas online y promos de hoy. Sin ubicación, solo online |
| `GET /api/basket?items=918:2,34:1&lat=…&lng=…&km=5` | Cuánto sale una lista entera en cada cadena. Primero, donde está todo |
| `GET /api/products/list?ids=918,34` | Los precios de hoy de una lista de productos |
| `GET /api/payment-options` | Los bancos, billeteras y clubes que tienen promos, para que cada uno marque los suyos |
| `GET /api/deals?lat=…&lng=…&km=5` | Lo más rebajado de cada categoría, cerca y online. Con `chains=1,2,3`, solo en esas cadenas |
| `GET /api/shops?lat=&lng=&km=` | Los locales, primero los que tienen sucursales cerca. Los formatos de una misma marca (Carrefour Express, Market…) van juntos |
| `GET /api/promotions/today` | Con qué conviene pagar hoy, por banco o billetera |
| `GET /api/categories` | Las categorías para empezar a comparar. Con `?search=`, las que coinciden |
| `GET /api/categories/289/comparison?lat=…&lng=…&km=5` | **¿Cuál me conviene?** Por kilo o litro si se consume; por año de uso si dura |

A la comparación se le puede pasar `productId`, para que ese producto salga siempre con su puesto, y `size`, uno de los grupos de tamaño que devuelve (`-1` para compararlos todos).

Lo de cada cuenta está en `GET` y `PATCH /api/me/settings`, `/api/me/items` y `DELETE /api/me`, que borra todo. Todas necesitan una cuenta.

Los importes van en centavos, igual que en la base.

## Cómo se mantiene al día

Casi todo corre solo en GitHub. Si algo falla, GitHub manda un mail y los datos que ya estaban quedan como estaban. La carga de precios avisa recién si también falla el segundo intento.

| Pipeline | Cuándo | Qué hace |
| --- | --- | --- |
| [Actualizar precios](../.github/workflows/actualizar-precios.yml) | Todos los días, de madrugada | SEPA, tiendas online y farmacias, promos de Carrefour y Changomás, Cuenta DNI, marcas mal cargadas y categorías estimadas. Si algo falla, una hora después hay un segundo intento, que repite solo esas fuentes |
| [Programar precios](../.github/workflows/programar-precios.yml) | Cada media hora, de 17 a 7 | Lanza la carga de precios una vez por día, desde la 1 de la mañana. Se llama tantas veces porque GitHub corre las tareas hasta ocho horas tarde |
| [Revisar vida útil](../.github/workflows/revisar-vida-util.yml) | Cada tres meses | Carga la última edición de reparaciones y de puntajes de durabilidad, y anota en un issue los estudios nuevos que encuentra |
| [Monitor de la base](../.github/workflows/base-de-datos.yml) | Cuatro veces por día | Evita que Supabase la pause. Avisa si no responde, si se está llenando o si una fuente dejó de actualizarse |
| Copia de la base | Todas las noches | Corre en un repositorio privado, porque las copias tienen datos de usuarios |

**Frávega y MODO no aceptan pedidos desde los servidores de GitHub.** Se cargan desde una computadora, con una tarea programada de Windows que corre todos los días a las 13. Si a esa hora está apagada, corre al prenderla. Son estos dos comandos:

```bash
npm run import:online -- --solo "Frávega"
npm run import:modo
```

**Casi la mitad de los productos no está en ninguna tienda online**, así que nadie dice su categoría. `estimate:categories` la deduce del nombre y la marca, comparando con los que ya están clasificados. Si no está claro, queda vacía. Se calcula de nuevo todos los días, y cuando una tienda empieza a vender el producto, vale la de la tienda. Medido con 6.698 productos de categoría conocida: acierta el 90%.

Los estudios de vida útil no se cargan solos: hay que leerlos para saber si el dato sirve y de qué país es. Los que ya se miraron están en `REVIEWED`, en `new-studies.ts`, para que no se avisen de nuevo.

El plan gratis de Supabase deja bajar 5 GB por mes. Por eso los precios se comparan adentro de la base y solo se trae lo que cambió.

## Cargar datos a mano

Desde `backend`, con `DATABASE_URL` en el `.env`. Se pueden repetir: no duplican nada. Este es el orden:

| Comando | Qué trae | De dónde |
| --- | --- | --- |
| `npm run migration:run` | Crea las tablas | |
| `npm run import:sepa` | Precios por sucursal, el último día publicado | [SEPA](https://datos.produccion.gob.ar/dataset/sepa-precios) |
| `npm run import:lifespan` | Vida útil y arreglos | PROMPT, ONU, HOP, encuesta de Perú, índice de durabilidad de Francia, Open Repair |
| `npm run import:online` | Tiendas online: precio, foto y categoría | Supermercados, farmacias, perfumerías y casas de electrodomésticos: la lista está en `stores.ts` |
| `npm run import:branches` | Revisa en sus webs qué hay en cada sucursal de Jumbo, Disco, Vea, Carrefour y Changomas (`-- Carrefour` revisa solo esa). `import:online` ya lo hace al final. Carrefour Express no se revisa: no vende por la web | Jumbo, Disco, Vea, Carrefour y Changomas |
| `npm run import:store-promos` | Promos de Carrefour y Changomás con bancos, billeteras y clubes | Sus páginas |
| `npm run import:modo` | Promos de bancos y billeteras | MODO |
| `npm run import:cuenta-dni` | Promos de Cuenta DNI | Banco Provincia |
| `npm run import:pending` | Repite las cargas diarias que hoy fallaron | Las mismas páginas |
| `npm run correct:brands` | Corrige las marcas mal cargadas: si el nombre dice otra marca conocida, vale la del nombre | Los nombres ya cargados |
| `npm run estimate:categories` | Deduce la categoría de los productos que ninguna tienda clasificó | Los nombres ya cargados |
| `npm run find:studies` | Muestra estudios nuevos sobre vida útil. No carga nada | OpenAlex, Zenodo, Unión Europea |
| `npm run db:check` | Dice si la base está bien, cuánto ocupa y si hay datos viejos | |

`import:sepa` e `import:lifespan` también aceptan un archivo ya bajado: `npm run import:sepa -- archivo.zip`.
