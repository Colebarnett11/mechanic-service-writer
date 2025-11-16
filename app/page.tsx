"use client";

import { useEffect, useState } from "react";
import jsPDF from "jspdf";

type LineItemType = "labor" | "part";

interface LineItem {
  id: number;
  type: LineItemType;
  description: string;
  qty: number;
  rate: number; // per hour or per unit
}

interface Customer {
  name: string;
  phone: string;
  email: string;
}

interface Vehicle {
  year: string;
  make: string;
  model: string;
  vin: string;
  mileage: string;
}

interface WorkOrder {
  id: number;
  createdAt: string;
  customer: Customer;
  vehicle: Vehicle;
  customerText: string;
  aiResult: string;
  items: LineItem[];
  subtotal: number;
  tax: number;
  total: number;
}

const TAX_RATE = 0.0975; // 9.75%

export default function Home() {
  // Customer state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // Vehicle state
  const [vehicleYear, setVehicleYear] = useState("");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [vehicleVin, setVehicleVin] = useState("");
  const [vehicleMileage, setVehicleMileage] = useState("");

  // Complaint + AI text
  const [customerText, setCustomerText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Parts & labor state
  const [items, setItems] = useState<LineItem[]>([]);
  const [nextItemId, setNextItemId] = useState(1);
  const [newItemType, setNewItemType] = useState<LineItemType>("labor");
  const [newItemDescription, setNewItemDescription] = useState("");
  const [newItemQty, setNewItemQty] = useState(1);
  const [newItemRate, setNewItemRate] = useState(0);

  // Saved work orders
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);

  // Load saved work orders from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("workOrders");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as WorkOrder[];
        setWorkOrders(parsed);
      } catch {
        // ignore bad data
      }
    }
  }, []);

  // Save work orders to localStorage whenever they change
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("workOrders", JSON.stringify(workOrders));
  }, [workOrders]);

  // Totals
  const subtotal = items.reduce(
    (sum, item) => sum + item.qty * item.rate,
    0
  );
  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;

  // Build a combined vehicle info string for the AI prompt
  const vehicleInfoString = [
    vehicleYear,
    vehicleMake,
    vehicleModel,
  ]
    .filter(Boolean)
    .join(" ") || "Unknown vehicle";

  const vehicleExtra =
    [vehicleVin ? `VIN: ${vehicleVin}` : "", vehicleMileage ? `${vehicleMileage} miles` : ""]
      .filter(Boolean)
      .join(" | ") || "";

  const fullVehicleInfoForAI = vehicleExtra
    ? `${vehicleInfoString} (${vehicleExtra})`
    : vehicleInfoString;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setResult("");

    try {
      const res = await fetch("/api/ai-service-writer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vehicleInfo: fullVehicleInfoForAI,
          customerText,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong.");
      } else {
        setResult(data.result);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Network error.");
    } finally {
      setLoading(false);
    }
  }

  function handleAddItem() {
    if (!newItemDescription.trim()) return;
    const item: LineItem = {
      id: nextItemId,
      type: newItemType,
      description: newItemDescription.trim(),
      qty: newItemQty || 1,
      rate: newItemRate || 0,
    };
    setItems((prev) => [...prev, item]);
    setNextItemId((id) => id + 1);
    setNewItemDescription("");
    setNewItemQty(1);
    setNewItemRate(0);
  }

  function handleDeleteItem(id: number) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function handleSaveWorkOrder() {
    if (!customerName || !customerText || !result) {
      setErrorMsg(
        "You need at least customer name, complaint, and AI text before saving."
      );
      return;
    }

    const customer: Customer = {
      name: customerName,
      phone: customerPhone,
      email: customerEmail,
    };

    const vehicle: Vehicle = {
      year: vehicleYear,
      make: vehicleMake,
      model: vehicleModel,
      vin: vehicleVin,
      mileage: vehicleMileage,
    };

    const order: WorkOrder = {
      id: Date.now(),
      createdAt: new Date().toLocaleString(),
      customer,
      vehicle,
      customerText,
      aiResult: result,
      items,
      subtotal,
      tax,
      total,
    };

    setWorkOrders((prev) => [order, ...prev]);
    setErrorMsg("");
  }

  function handleLoadWorkOrder(order: WorkOrder) {
    setCustomerName(order.customer?.name || "");
    setCustomerPhone(order.customer?.phone || "");
    setCustomerEmail(order.customer?.email || "");

    setVehicleYear(order.vehicle?.year || "");
    setVehicleMake(order.vehicle?.make || "");
    setVehicleModel(order.vehicle?.model || "");
    setVehicleVin(order.vehicle?.vin || "");
    setVehicleMileage(order.vehicle?.mileage || "");

    setCustomerText(order.customerText);
    setResult(order.aiResult);
    setItems(order.items || []);
  }

  function handleExportPdf(order?: WorkOrder) {
    const doc = new jsPDF();
    let y = 10;

    const selectedOrder =
      order ||
      ({
        createdAt: new Date().toLocaleString(),
        customer: {
          name: customerName,
          phone: customerPhone,
          email: customerEmail,
        },
        vehicle: {
          year: vehicleYear,
          make: vehicleMake,
          model: vehicleModel,
          vin: vehicleVin,
          mileage: vehicleMileage,
        },
        customerText,
        aiResult: result,
        items,
        subtotal,
        tax,
        total,
      } as WorkOrder);

    const vehicleLine = [
      selectedOrder.vehicle.year,
      selectedOrder.vehicle.make,
      selectedOrder.vehicle.model,
    ]
      .filter(Boolean)
      .join(" ");

    const vehicleDetails = [
      selectedOrder.vehicle.vin ? `VIN: ${selectedOrder.vehicle.vin}` : "",
      selectedOrder.vehicle.mileage
        ? `${selectedOrder.vehicle.mileage} miles`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    doc.setFontSize(16);
    doc.text("AI Service Writer – Work Order", 10, y);
    y += 8;

    doc.setFontSize(11);
    doc.text(`Date: ${selectedOrder.createdAt}`, 10, y);
    y += 6;

    doc.text(
      `Customer: ${selectedOrder.customer.name || "-"}${
        selectedOrder.customer.phone ? ` | ${selectedOrder.customer.phone}` : ""
      }${
        selectedOrder.customer.email ? ` | ${selectedOrder.customer.email}` : ""
      }`,
      10,
      y
    );
    y += 6;

    doc.text(
      `Vehicle: ${vehicleLine || "Unknown vehicle"}`,
      10,
      y
    );
    y += 6;
    if (vehicleDetails) {
      doc.text(vehicleDetails, 10, y);
      y += 6;
    }

    doc.text("Customer Complaint:", 10, y);
    y += 5;
    const splitComplaint = doc.splitTextToSize(
      selectedOrder.customerText || "-",
      190
    );
    doc.text(splitComplaint, 10, y);
    y += splitComplaint.length * 5 + 3;

    doc.text("AI Work Order Text:", 10, y);
    y += 5;
    const splitResult = doc.splitTextToSize(
      selectedOrder.aiResult || "-",
      190
    );
    doc.text(splitResult, 10, y);
    y += splitResult.length * 5 + 3;

    if (selectedOrder.items && selectedOrder.items.length > 0) {
      doc.text("Parts & Labor:", 10, y);
      y += 5;

      selectedOrder.items.forEach((item) => {
        const line = `${item.type.toUpperCase()} - ${
          item.description
        } | Qty: ${item.qty} | Rate: $${item.rate.toFixed(
          2
        )} | Line: $${(item.qty * item.rate).toFixed(2)}`;
        const splitLine = doc.splitTextToSize(line, 190);
        doc.text(splitLine, 10, y);
        y += splitLine.length * 5 + 2;
      });

      y += 4;
      doc.text(`Subtotal: $${selectedOrder.subtotal.toFixed(2)}`, 10, y);
      y += 5;
      doc.text(
        `Tax (${(TAX_RATE * 100).toFixed(2)}%): $${selectedOrder.tax.toFixed(
          2
        )}`,
        10,
        y
      );
      y += 5;
      doc.text(`Total: $${selectedOrder.total.toFixed(2)}`, 10, y);
    }

    doc.save("work-order.pdf");
  }

  return (
    <main className="min-h-screen flex flex-col items-center bg-gray-100 p-4 space-y-6">
      <div className="w-full max-w-3xl bg-white shadow-lg rounded-xl p-6 space-y-4">
        <h1 className="text-2xl font-bold text-center">
          AI Service Writer – Work Order Helper
        </h1>

        {/* CUSTOMER + VEHICLE */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Customer Name
              </label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. John Smith"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Phone
              </label>
              <input
                type="tel"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="e.g. 615-555-1234"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Email
              </label>
              <input
                type="email"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="e.g. john@example.com"
              />
            </div>
          </div>

          {/* Vehicle info */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Year
              </label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={vehicleYear}
                onChange={(e) => setVehicleYear(e.target.value)}
                placeholder="e.g. 2017"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Make
              </label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={vehicleMake}
                onChange={(e) => setVehicleMake(e.target.value)}
                placeholder="e.g. Ford"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Model
              </label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                placeholder="e.g. F-350"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                VIN
              </label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={vehicleVin}
                onChange={(e) => setVehicleVin(e.target.value)}
                placeholder="Last 8 or full VIN"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Mileage
              </label>
              <input
                type="text"
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={vehicleMileage}
                onChange={(e) => setVehicleMileage(e.target.value)}
                placeholder="e.g. 152,321"
              />
            </div>
          </div>

          {/* Complaint */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Customer Complaint (their exact words)
            </label>
            <textarea
              className="w-full border rounded-md px-3 py-2 text-sm h-24"
              placeholder='e.g. "Truck vibrates at 60 mph and pulls right when braking."'
              value={customerText}
              onChange={(e) => setCustomerText(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !customerText}
            className="w-full bg-black text-white rounded-md py-2 text-sm font-semibold disabled:opacity-60"
          >
            {loading ? "Creating Work Order…" : "Generate Work Order Text"}
          </button>
        </form>

        {/* Error */}
        {errorMsg && (
          <div className="text-red-600 text-sm border border-red-200 rounded-md p-2">
            Error: {errorMsg}
          </div>
        )}

        {/* AI result + actions */}
        {result && (
          <div className="space-y-2">
            <div className="border rounded-md p-3 bg-gray-50 whitespace-pre-wrap text-sm">
              {result}
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSaveWorkOrder}
                className="flex-1 border rounded-md py-2 text-sm font-semibold"
              >
                Save Work Order
              </button>
              <button
                onClick={() => handleExportPdf()}
                className="flex-1 border rounded-md py-2 text-sm font-semibold"
              >
                Export PDF
              </button>
            </div>
          </div>
        )}

        {/* Parts & labor section */}
        <div className="border-t pt-4 space-y-3">
          <h2 className="font-semibold text-sm">Parts & Labor</h2>

          <div className="flex flex-wrap gap-2 items-end">
            <select
              className="border rounded-md px-2 py-1 text-sm"
              value={newItemType}
              onChange={(e) => setNewItemType(e.target.value as LineItemType)}
            >
              <option value="labor">Labor</option>
              <option value="part">Part</option>
            </select>

            <input
              className="flex-1 border rounded-md px-2 py-1 text-sm"
              placeholder="Description"
              value={newItemDescription}
              onChange={(e) => setNewItemDescription(e.target.value)}
            />

            <input
              type="number"
              className="w-20 border rounded-md px-2 py-1 text-sm"
              placeholder="Qty"
              value={newItemQty}
              onChange={(e) => setNewItemQty(Number(e.target.value) || 1)}
            />

            <input
              type="number"
              className="w-28 border rounded-md px-2 py-1 text-sm"
              placeholder="Rate"
              value={newItemRate}
              onChange={(e) => setNewItemRate(Number(e.target.value) || 0)}
            />

            <button
              type="button"
              onClick={handleAddItem}
              className="border rounded-md px-3 py-1 text-sm font-semibold"
            >
              Add
            </button>
          </div>

          {items.length > 0 && (
            <div className="text-xs">
              <table className="w-full text-left border mt-2">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-1 border">Type</th>
                    <th className="p-1 border">Description</th>
                    <th className="p-1 border">Qty</th>
                    <th className="p-1 border">Rate</th>
                    <th className="p-1 border">Line</th>
                    <th className="p-1 border">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-1 border">{item.type}</td>
                      <td className="p-1 border">{item.description}</td>
                      <td className="p-1 border">{item.qty}</td>
                      <td className="p-1 border">
                        ${item.rate.toFixed(2)}
                      </td>
                      <td className="p-1 border">
                        ${(item.qty * item.rate).toFixed(2)}
                      </td>
                      <td className="p-1 border">
                        <button
                          className="text-red-600"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-2 text-right space-y-1">
                <div>Subtotal: ${subtotal.toFixed(2)}</div>
                <div>
                  Tax ({(TAX_RATE * 100).toFixed(2)}%): ${tax.toFixed(2)}
                </div>
                <div className="font-semibold">
                  Total: ${total.toFixed(2)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved work orders list */}
      {workOrders.length > 0 && (
        <div className="w-full max-w-3xl bg-white shadow rounded-xl p-4 space-y-2">
          <h2 className="font-semibold text-sm">Saved Work Orders</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {workOrders.map((order) => {
              const vehicleLine = [
                order.vehicle.year,
                order.vehicle.make,
                order.vehicle.model,
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <div
                  key={order.id}
                  className="border rounded-md p-2 flex justify-between items-start gap-2"
                >
                  <div>
                    <div className="font-semibold">
                      {order.customer.name || "Unknown customer"}
                    </div>
                    <div className="text-gray-500">
                      {vehicleLine || "Unknown vehicle"}
                    </div>
                    <div className="text-gray-400 text-[10px]">
                      {order.createdAt}
                    </div>
                    <div className="mt-1 line-clamp-2">
                      {order.customerText}
                    </div>
                    <div className="mt-1">
                      Total: ${order.total.toFixed(2)}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      className="border rounded-md px-2 py-1"
                      onClick={() => handleLoadWorkOrder(order)}
                    >
                      Load
                    </button>
                    <button
                      className="border rounded-md px-2 py-1"
                      onClick={() => handleExportPdf(order)}
                    >
                      PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}