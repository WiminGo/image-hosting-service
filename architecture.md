# Архитектура проекта

## Обзор

Проект **Image Hosting Service** — это веб-приложение для организации и хранения изображений в виде альбомов. На этапе каркаса реализована базовая структура с работающей навигацией, mock-данными и полноценным UI. 

## Структура
```text
js_coursework/
├── lab6/
│   ├── apps/
│   │   ├── client/src/
│   │   │   ├── api/albums.ts            # HTTP-запросы к серверу
│   │   │   ├── components/AlbumsGate.tsx # загрузка и ошибка
│   │   │   ├── context/                 # albumsContext.ts, AlbumsProvider.tsx
│   │   │   ├── pages/                   # Home, Album, Upload, ImageViewer, NotFound
│   │   │   ├── App.tsx, App.test.tsx, main.tsx
│   │   │   └── types.ts, index.css, setupTests.ts
│   │   └── server/
│   │       ├── src/                     # index.ts (запуск), app.ts (API), store.ts (JSON), app.test.ts
│   │       ├── data/db.json             # метаданные (создаётся при работе)
│   │       └── uploads/                 # файлы (создаётся при работе)
│   ├── packages/ui/src/                 # компоненты, их тесты, index.ts, setupTests.ts
│   └── docs/screenshots/                # скриншоты приложения
├── architecture.md
├── mvp.md
└── README.md
```

## Технологический стек

| Категория | Технология | Версия | Назначение |
|---|---|---|---|
| **UI-фреймворк** | React | 19.3.1 | Построение пользовательского интерфейса |
| **Маршрутизация** | React Router | 7.18.7 | Клиентская навигация (SPA) |
| **Сборка клиента** | Vite | 7.3.8 | Быстрая dev-сборка и бандлинг |
| **Сервер** | Express | 4.22.3 | REST API (подготовка к MVP) |
| **Загрузка файлов** | multer | ^2.0.2 | Приём multipart/form-data |
| **CORS** | cors | ^2.8.5 | Доступ к API с другого origin |
| **Типизация** | TypeScript | 5.9.3 | Строгая типизация во всех проектах |
| **Тестирование** | Jest 30.5.2 + ts-jest 29.4.15 + @testing-library/react 16.3.3 | — | Юнит-тесты с покрытием ≥ 70% |
| **Линтинг** | ESLint 9.39.5 + typescript-eslint 8.74.0 | — | Контроль качества кода |
| **Стилизация** | CSS (обычный) | — | Глобальные стили и классы компонентов |

## Компоненты библиотеки `@image-host/ui`

Библиотека содержит переиспользуемые UI-компоненты с полной типизацией и тестовым покрытием:

| Компонент | Назначение |
|---|---|
| `Button` | Кнопка с поддержкой состояний `disabled`, `onClick` |
| `Header` | Шапка приложения с логотипом и слотом для навигации |
| `Input` | Текстовое поле с label и поддержкой placeholder |
| `Select` | Выпадающий список с вариантами |
| `FileUpload` | Зона выбора файла (input type="file") |
| `ImageCard` | Карточка изображения с опциональным заголовком |
| `ImageGallery` | Галерея, которая получает изображения и обработчики действий через props |
| `AlbumCard` | Карточка альбома с обложкой и счётчиком изображений |

Каждый компонент покрыт юнит-тестами. Общее покрытие библиотеки: **Statements 97%**, **Branches 89%**, **Functions 93%**, **Lines 96%**.

## Страницы клиента (`apps/client`)

| Страница | Файл | Описание |
|---|---|---|
| Главная | `HomePage.tsx` | Список альбомов + форма создания нового альбома |
| Альбом | `AlbumPage.tsx` | Страница альбома, отображает переиспользуемый `ImageGallery` |
| Загрузка | `UploadPage.tsx` | Форма загрузки изображения с выбором альбома |
| Просмотр | `ImageViewerPage.tsx` | Полноразмерный предпросмотр изображения |

## Структура роутинга

```text
BrowserRouter
└── AlbumsProvider
    └── App (общий макет: Header + main)
        └── AlbumsGate (загрузка / ошибка)
            ├── /            HomePage
            ├── /album/:id   AlbumPage
            ├── /upload      UploadPage
            ├── /image/:id   ImageViewerPage
            └── *            NotFoundPage (404)
```

Кнопка «Загрузить в этот альбом» открывает `/upload?albumId=:id`, и альбом уже выбран в форме.

Маршруты плоские, внутри общего макета `App`. Защищённых маршрутов нет: авторизация не входит в MVP.

## Взаимодействие проектов

Клиент использует `@image-host/ui` как workspace-зависимость. Запросы `/api` и `/uploads` в dev-режиме Vite проксирует на `http://localhost:3000`. `ImageGallery` принимает список объектов и обработчики через props; карточка показывает название альбома, а полная подпись доступна при наведении.

## API

| Метод и путь | Тело запроса | Ответ |
|---|---|---|
| `GET /api/health` | — | `200 { status }` |
| `GET /api/albums` | — | `200 Album[]` |
| `POST /api/albums` | JSON `{ title }` | `201 Album`, `400 { error }` |
| `POST /api/images` | multipart: `image`, `title`, `albumId` | `201 Image`, `400 { error }` |
| `DELETE /api/images/:id` | — | `200 Image`, `404 { error }` |
| `GET /uploads/:file` | — | файл изображения |

Принимаются JPEG, PNG, GIF и WebP размером до 5 МБ.

## Модель данных

```typescript
interface Image { id: string; albumId: string; title: string; src: string }
interface Album { id: string; title: string; coverUrl: string; images: Image[] }
```

В `data/db.json` лежат два списка: `albums` (`id`, `title`) и `images`. Поля `images` и `coverUrl` альбома сервер вычисляет при ответе.

## Тестирование

- **Фреймворк**: Jest + ts-jest
- **Среда**: `jsdom` для клиентских тестов, `node` для серверных
- **Утилиты**: `@testing-library/react` для рендеринга компонентов
- **Требование**: покрытие библиотеки `@image-host/ui` — **не менее 70%** по всем метрикам (statements, branches, functions, lines)

## Сборка

| Команда | Описание |
|---|---|
| `npm run build` | Сборка всех проектов (UI → Client → Server) |
| `npm run dev` | Запуск dev-серверов для client и server |
| `npm run lint` | Проверка кода ESLint (без предупреждений и ошибок) |
| `npm run test` | Запуск всех тестов с отчётом о покрытии |

## Конфигурация TypeScript

Во всех проектах включены строгие настройки:
- `strict: true`
- `noImplicitAny: true`
- `skipLibCheck: true`

Использование `any`, `var`, в исходном коде **запрещено**.