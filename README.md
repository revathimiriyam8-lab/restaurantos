# RestaurantOS — Restaurant Management System

RestaurantOS is a restaurant operations management platform designed to organize menus, tables, reservations, customer orders, kitchen workflows, ingredients, suppliers, staff, and operational reports.

## Features

- Restaurant operations dashboard
- Restaurant profile management
- Menu management studio
- Food categories and menu items
- Table management
- Reservation management
- Customer order management
- Kitchen display system
- Order status tracking
- Ingredient and inventory management
- Recipe management
- Recipe costing
- Supplier management
- Staff management
- Staff shift scheduling
- Expense tracking
- Operational reports
- Search and filtering

## Core Workflows

- Reservations are associated with restaurant tables.
- Orders contain selected menu items.
- Kitchen status updates are reflected in order records.
- Recipes reference ingredients.
- Inventory records track ingredient quantities.
- Supplier records organize purchasing information.

## Technology Stack

- Python
- Flask
- Flask Blueprints
- HTML5
- CSS3
- JavaScript
- Bootstrap 5
- JSON file-based storage
- Flask Sessions

## Project Structure

```text
RestaurantOS/
├── app.py
├── config.py
├── requirements.txt
├── data/
├── blueprints/
│   ├── auth/
│   ├── dashboard/
│   ├── menu/
│   ├── tables/
│   ├── reservations/
│   ├── orders/
│   ├── kitchen/
│   ├── inventory/
│   ├── suppliers/
│   └── reports/
├── templates/
├── static/
│   ├── css/
│   ├── js/
│   └── assets/
└── README.md
```

## Installation

```bash
git clone YOUR_REPOSITORY_URL
cd RestaurantOS
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Visit `http://127.0.0.1:5000/`.

## Storage

Uses local JSON files to store restaurant operations and related records. Payments and financial transactions are simulated. No database or external API key is required.

## Design Direction

A distinctive restaurant-inspired visual identity using aubergine, cream, burnt orange, and muted olive.

## Project Goal

To demonstrate an integrated restaurant operations environment with connected workflows and an interactive management interface.
