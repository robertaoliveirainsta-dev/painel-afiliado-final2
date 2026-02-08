import React, { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  Upload,
  TrendingUp,
  DollarSign,
  ShoppingCart,
  AlertCircle,
  Filter,
  CheckCircle,
  Search,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  LayoutDashboard,
  Link2Off,
  X,
  Loader2,
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell,
} from "recharts";

// --- COMPONENTES VISUAIS ---

const Card = ({ children, className = "" }) => (
  <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}>
    {children}
  </div>
);

const StatCard = ({ title, value, subtext, icon: Icon, trend, colorClass, highlight }) => (
  <Card className={`p-6 transition-all duration-200 hover:shadow-md ${highlight ? "ring-2 ring-blue-500 ring-offset-2" : ""}`}>
    <div className="flex justify-between items-start mb-4">
      <div className={`p-3 rounded-xl ${colorClass} bg-opacity-10`}>
        <Icon className={`w-6 h-6 ${colorClass.replace("bg-", "text-")}`} />
      </div>
      {trend && (
        <div
          className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${
            trend === "up" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
          }`}
        >
          {trend === "up" ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
        </div>
      )}
    </div>
    <div>
      <p className="text-sm font-semibold text-slate-500 mb-1 tracking-wide uppercase text-[10px]">{title}</p>
      <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{value}</h3>
      {subtext && <p className="text-xs text-slate-400 mt-2 font-medium">{subtext}</p>}
    </div>
  </Card>
);

const Button = ({ children, onClick, variant = "primary", className = "", disabled = false }) => {
  const baseStyle =
    "px-4 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 flex items-center gap-2 justify-center focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-slate-900 text-white hover:bg-slate-800 focus:ring-slate-900 shadow-lg shadow-slate-200",
    outline: "border border-slate-300 text-slate-700 hover:bg-slate-50 focus:ring-slate-200 bg-white",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  };
  return (
    <button type="button" onClick={onClick} className={`${baseStyle} ${variants[variant]} ${className}`} disabled={disabled}>
      {children}
    </button>
  );
};

const Badge = ({ children, color = "slate" }) => {
  const colors = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    red: "bg-rose-50 text-rose-700 border-rose-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wide border ${colors[color] || colors.slate}`}>
      {children}
    </span>
  );
};

const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden relative">
        <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 className="font-bold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-slate-200 text-slate-500 transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6">{children}</div>
        <div className="p-4 bg-slate-50 flex justify-end">
          <Button variant="outline" onClick={onClose} className="h-9 text-xs">
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
};

// --- UTILITÁRIOS ---

const formatCurrency = (value) => {
  if (isNaN(value)) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
};

const parseNumber = (value) => {
  if (typeof value === "number") return value;
  if (!value) return 0;

  let clean = value.toString().trim().replace(/[^\d.,-]/g, "");

  if (clean.includes(",") && (!clean.includes(".") || clean.indexOf(".") < clean.indexOf(","))) {
    clean = clean.replace(/\./g, "").replace(",", ".");
  } else {
    clean = clean.replace(/,/g, "");
  }

  const result = parseFloat(clean);
  return isNaN(result) ? 0 : result;
};

// --- APP PRINCIPAL ---

export default function App() {
  const [shopeeData, setShopeeData] = useState([]);
  const [metaData, setMetaData] = useState([]);
  const [activeTab, setActiveTab] = useState("upload");
  const [viewMode, setViewMode] = useState("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [processingStatus, setProcessingStatus] = useState("");

  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [shopeeFileName, setShopeeFileName] = useState(null);
  const [metaFileName, setMetaFileName] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const shopeeInputRef = useRef(null);
  const metaInputRef = useRef(null);

  // --- LÓGICA DE UPLOAD COM PAPAPARSE ---

  const handleFileUpload = (event, type) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    setProcessingStatus(`Lendo ${file.name}...`);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      encoding: "UTF-8",
      complete: (results) => {
        try {
          const rows = results.data || [];

          if (type === "shopee") {
            const processed = rows
              .map((row) => {
                const lowerRow = {};
                Object.keys(row || {}).forEach((key) => {
                  lowerRow[key.toLowerCase().trim()] = row[key];
                });

                const subId =
                  lowerRow["sub_id1"] ||
                  lowerRow["sub_id"] ||
                  lowerRow["sub id"] ||
                  lowerRow["tracking_code"] ||
                  "";

                const status = lowerRow["status do pedido"] || lowerRow["status"] || "Concluído";

                const valVenda =
                  lowerRow["valor de compra(r$)"] ||
                  lowerRow["valor_venda"] ||
                  lowerRow["total amount"] ||
                  "0";

                const valComissao =
                  lowerRow["comissão líquida do afiliado(r$)"] ||
                  lowerRow["comissão total do pedido(r$)"] ||
                  lowerRow["comissao"] ||
                  "0";

                const qtdItens = lowerRow["qtd"] || lowerRow["itens"] || "1";

                return {
                  sub_id: (subId || "").toString().trim(),
                  status: (status || "").toString().toLowerCase(),
                  valor_venda: parseNumber(valVenda),
                  comissao: parseNumber(valComissao),
                  itens: parseNumber(qtdItens),
                };
              })
              .filter((r) => r.valor_venda > 0);

            if (processed.length === 0) {
              setErrorMsg("Erro Shopee: Nenhuma venda válida encontrada. Verifique se o CSV tem as colunas corretas.");
              setProcessingStatus("");
            } else {
              setShopeeData(processed);
              setShopeeFileName(file.name);
              setProcessingStatus("");
            }
          } else {
            const processed = rows
              .map((row) => {
                const lowerRow = {};
                Object.keys(row || {}).forEach((key) => {
                  lowerRow[key.toLowerCase().trim()] = row[key];
                });

                const rawName = lowerRow["campaign name"] || lowerRow["nome da campanha"] || "";

                const spendRaw =
                  lowerRow["amount spent"] ||
                  lowerRow["amount spent (brl)"] ||
                  lowerRow["valor gasto"] ||
                  lowerRow["valor usado (brl)"] ||
                  "0";

                const clicksRaw =
                  lowerRow["clicks"] ||
                  lowerRow["cliques"] ||
                  lowerRow["cliques no link únicos"] ||
                  lowerRow["cliques no link"] ||
                  "0";

                return {
                  campaign_name: rawName || "Desconhecida",
                  spend: parseNumber(spendRaw),
                  clicks: parseNumber(clicksRaw),
                };
              })
              .filter((r) => {
                if (r.campaign_name === "Desconhecida" && r.spend === 0) return false;
                return r.spend > 0 || r.clicks > 0;
              });

            if (processed.length === 0) {
              setErrorMsg("Erro Meta: Nenhuma campanha válida encontrada. Verifique se exportou as colunas 'Nome da campanha' e 'Valor usado'.");
              setProcessingStatus("");
            } else {
              setMetaData(processed);
              setMetaFileName(file.name);
              setProcessingStatus("");
            }
          }
        } catch (err) {
          setErrorMsg("Erro ao processar dados: " + err.message);
          setProcessingStatus("");
        }
      },
      error: (error) => {
        setErrorMsg("Erro ao ler CSV: " + error.message);
        setProcessingStatus("");
      },
    });
  };

  const loadDemoData = () => {
    setIsLoading(true);
    setTimeout(() => {
      setShopeeData([
        { sub_id: "verao2026", status: "concluído", valor_venda: 200.0, comissao: 30.0, itens: 2 },
        { sub_id: "verao2026", status: "concluído", valor_venda: 150.0, comissao: 22.5, itens: 1 },
        { sub_id: "", status: "concluído", valor_venda: 500.0, comissao: 75.0, itens: 10 },
        { sub_id: "influencer_top", status: "concluído", valor_venda: 1000.0, comissao: 150.0, itens: 5 },
        { sub_id: "promo_insta", status: "cancelado", valor_venda: 100.0, comissao: 15.0, itens: 1 },
        { sub_id: "parceiro_x", status: "concluído", valor_venda: 300.0, comissao: 45.0, itens: 3 },
      ]);
      setMetaData([
        { campaign_name: "Campanha Verão [verao2026]", spend: 40.0, clicks: 100 },
        { campaign_name: "Parceria Influencer [influencer_top]", spend: 80.0, clicks: 250 },
        { campaign_name: "Campanha Sem Venda", spend: 30.0, clicks: 50 },
      ]);
      setShopeeFileName("demo_shopee.csv");
      setMetaFileName("demo_meta.csv");
      setActiveTab("dashboard");
      setIsLoading(false);
    }, 600);
  };

  // --- LÓGICA DE CRUZAMENTO (CORE) ---

  const dashboardData = useMemo(() => {
    if (shopeeData.length === 0 && metaData.length === 0) return null;

    const trackedSales = {};
    const organicSales = [];

    let totalPaidCommission = 0;
    let totalOrganicCommission = 0;
    let totalPaidGMV = 0;
    let totalOrganicGMV = 0;

    shopeeData.forEach((sale) => {
      if (sale.status.includes("cancelado") || sale.status.includes("inválido") || sale.status.includes("devolvido")) return;

      if (sale.sub_id && sale.sub_id.length > 1) {
        const id = sale.sub_id.toLowerCase().trim();
        if (!trackedSales[id]) trackedSales[id] = { gmv: 0, commission: 0, items: 0, orderCount: 0 };

        trackedSales[id].gmv += sale.valor_venda;
        trackedSales[id].commission += sale.comissao;
        trackedSales[id].items += sale.itens;
        trackedSales[id].orderCount += 1;

        totalPaidCommission += sale.comissao;
        totalPaidGMV += sale.valor_venda;
      } else {
        organicSales.push(sale);
        totalOrganicCommission += sale.comissao;
        totalOrganicGMV += sale.valor_venda;
      }
    });

    const matchedCampaigns = metaData.map((ad) => {
      const match = (ad.campaign_name || "").match(/\[(.*?)\]/);
      const cleanId = match ? match[1].toLowerCase().trim() : (ad.campaign_name || "").toLowerCase().replace(/[^a-z0-9]/g, "_");

      let sales = trackedSales[cleanId];

      if (!sales) {
        const foundKey = Object.keys(trackedSales).find((k) => k.includes(cleanId) || cleanId.includes(k));
        if (foundKey) {
          sales = trackedSales[foundKey];
          delete trackedSales[foundKey];
        }
      } else {
        delete trackedSales[cleanId];
      }

      const finalSales = sales || { gmv: 0, commission: 0, items: 0, orderCount: 0 };
      const profit = finalSales.commission - ad.spend;
      const roas = ad.spend > 0 ? finalSales.commission / ad.spend : 0;

      return {
        name: ad.campaign_name,
        cleanId,
        spend: ad.spend,
        gmv: finalSales.gmv,
        commission: finalSales.commission,
        items: finalSales.items,
        orderCount: finalSales.orderCount,
        profit,
        roas,
        clicks: ad.clicks,
      };
    });

    const unattributedCampaigns = [];
    Object.keys(trackedSales).forEach((key) => {
      const sales = trackedSales[key];
      unattributedCampaigns.push({
        name: key,
        cleanId: key,
        spend: 0,
        gmv: sales.gmv,
        commission: sales.commission,
        items: sales.items,
        orderCount: sales.orderCount,
        profit: sales.commission,
        roas: 0,
        clicks: 0,
      });
    });

    matchedCampaigns.sort((a, b) => b.spend - a.spend);
    unattributedCampaigns.sort((a, b) => b.commission - a.commission);

    const totalSpend = metaData.reduce((acc, curr) => acc + curr.spend, 0);
    const paidNetProfit = totalPaidCommission - totalSpend;
    const paidROAS = totalSpend > 0 ? totalPaidCommission / totalSpend : 0;
    const totalProfit = paidNetProfit + totalOrganicCommission;

    return {
      paid: {
        campaigns: matchedCampaigns,
        unattributed: unattributedCampaigns,
        totals: {
          gmv: totalPaidGMV,
          commission: totalPaidCommission,
          spend: totalSpend,
          profit: paidNetProfit,
          roas: paidROAS,
        },
      },
      organic: {
        sales: organicSales,
        totals: {
          gmv: totalOrganicGMV,
          commission: totalOrganicCommission,
          count: organicSales.length,
        },
      },
      global: {
        profit: totalProfit,
        commission: totalPaidCommission + totalOrganicCommission,
        gmv: totalPaidGMV + totalOrganicGMV,
      },
    };
  }, [shopeeData, metaData]);

  // --- RENDERIZAÇÃO ---

  if (activeTab === "upload" || !dashboardData) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
        <div className="max-w-4xl w-full bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden flex flex-col md:flex-row">
          <div className="md:w-5/12 bg-slate-900 p-8 text-white flex flex-col justify-between relative overflow-hidden">
            <div className="relative z-10">
              <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mb-6 backdrop-blur-sm border border-white/10">
                <LayoutDashboard className="text-white w-6 h-6" />
              </div>
              <h2 className="text-3xl font-bold mb-3 tracking-tight">
                Afiliado<span className="text-blue-400">Pro</span>
              </h2>
              <p className="text-slate-400 text-sm leading-relaxed">
                Inteligência financeira para afiliados Shopee. Separe automaticamente o que é mérito dos seus anúncios do que é venda orgânica.
              </p>
            </div>

            <div className="relative z-10 space-y-4 mt-8">
              <div className="flex items-center gap-3 text-sm text-slate-300">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <Filter size={14} className="text-blue-400" />
                </div>
                Separação Paid vs Orgânico
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-300">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <DollarSign size={14} className="text-emerald-400" />
                </div>
                Cálculo Real de Lucro
              </div>
            </div>
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-blue-600 rounded-full blur-[80px] opacity-20" />
          </div>

          <div className="md:w-7/12 p-10 flex flex-col justify-center">
            <h1 className="text-2xl font-bold text-slate-900 mb-8">Importar Relatórios</h1>

            <div className="grid gap-4">
              <div
                onClick={() => shopeeInputRef.current?.click()}
                className={`group border-2 border-dashed rounded-xl p-5 cursor-pointer transition-all ${
                  shopeeFileName ? "border-emerald-500 bg-emerald-50" : "border-slate-200 hover:border-slate-400"
                }`}
              >
                <input ref={shopeeInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={(e) => handleFileUpload(e, "shopee")} />
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-lg ${shopeeFileName ? "bg-emerald-200 text-emerald-700" : "bg-orange-100 text-orange-600"}`}>
                    <ShoppingCart size={20} />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-800 text-sm">Relatório Shopee</h3>
                    <p className="text-xs text-slate-500">{shopeeFileName || "CSV de Comissões"}</p>
                  </div>
                  {shopeeFileName && <CheckCircle className="text-emerald-500 w-5 h-5" />}
                </div>
              </div>

              <div
                onClick={() => metaInputRef.current?.click()}
                className={`group border-2 border-dashed rounded-xl p-5 cursor-pointer transition-all ${
                  metaFileName ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-slate-400"
                }`}
              >
                <input ref={metaInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={(e) => handleFileUpload(e, "meta")} />
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-lg ${metaFileName ? "bg-blue-200 text-blue-700" : "bg-blue-100 text-blue-600"}`}>
                    <Filter size={20} />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-800 text-sm">Relatório Meta Ads</h3>
                    <p className="text-xs text-slate-500">{metaFileName || "CSV de Anúncios"}</p>
                  </div>
                  {metaFileName && <CheckCircle className="text-blue-500 w-5 h-5" />}
                </div>
              </div>
            </div>

            {processingStatus && (
              <div className="mt-4 p-3 bg-blue-50 border border-blue-100 text-blue-700 rounded-lg text-xs flex items-center gap-2">
                <Loader2 className="animate-spin" size={14} /> {processingStatus}
              </div>
            )}

            {errorMsg && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-100 text-rose-700 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle size={14} /> {errorMsg}
              </div>
            )}

            <div className="mt-8 space-y-3">
              <Button className="w-full py-3" disabled={!shopeeFileName && !metaFileName} onClick={() => setActiveTab("dashboard")}>
                Gerar Análise
              </Button>

              <div className="text-center">
                <button onClick={loadDemoData} className="text-xs text-slate-400 hover:text-slate-600 underline">
                  {isLoading ? "Carregando..." : "Testar com dados de exemplo"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { paid, organic, global } = dashboardData;

  const pieData = [
    { name: "Comissão Paga", value: paid.totals.commission, color: "#3b82f6" },
    { name: "Comissão Orgânica", value: organic.totals.commission, color: "#10b981" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
      <Modal isOpen={!!selectedCampaign} onClose={() => setSelectedCampaign(null)} title="Volume de Pedidos">
        {selectedCampaign && (
          <div className="space-y-6">
            <div className="text-center">
              <p className="text-sm text-slate-500 mb-1">Campanha/Sub_ID</p>
              <h4 className="font-bold text-lg text-slate-900">{selectedCampaign.name}</h4>
              <p className="font-mono text-xs text-slate-400 mt-1">{selectedCampaign.cleanId}</p>
            </div>

            <div className="bg-slate-50 rounded-xl p-6 flex flex-col items-center justify-center border border-slate-100">
              <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-3">
                <ShoppingCart size={32} />
              </div>
              <span className="text-4xl font-extrabold text-slate-900">{selectedCampaign.orderCount || 0}</span>
              <span className="text-sm font-medium text-slate-500 uppercase tracking-wide mt-1">Pedidos Realizados</span>
            </div>

            <div className="text-xs text-center text-slate-400 leading-relaxed">
              Este número representa a quantidade de transações únicas identificadas no relatório da Shopee vinculadas a este código de rastreio.
            </div>
          </div>
        )}
      </Modal>

      <nav className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="bg-slate-900 text-white p-1.5 rounded-lg">
                <LayoutDashboard size={18} />
              </div>
              <span className="font-bold text-lg tracking-tight">
                Afiliado<span className="text-blue-600">Pro</span>
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <div className="hidden md:flex bg-slate-100 p-1 rounded-lg">
                <button
                  onClick={() => setViewMode("overview")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    viewMode === "overview" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  Visão Geral
                </button>
                <button
                  onClick={() => setViewMode("paid")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    viewMode === "paid" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  Tráfego Pago
                </button>
                <button
                  onClick={() => setViewMode("organic")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    viewMode === "organic" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  Orgânico
                </button>
              </div>

              <Button
                variant="outline"
                className="ml-4 h-8 px-3 text-xs"
                onClick={() => {
                  setShopeeData([]);
                  setMetaData([]);
                  setShopeeFileName(null);
                  setMetaFileName(null);
                  setActiveTab("upload");
                }}
              >
                <Upload className="w-3.5 h-3.5" /> Novo
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard
            title="Lucro Líquido Global"
            value={formatCurrency(global.profit)}
            subtext="Receita Total - Gasto Ads"
            icon={Wallet}
            colorClass={global.profit >= 0 ? "bg-slate-800 text-white" : "bg-rose-600 text-white"}
            highlight={true}
          />
          <StatCard
            title="Comissão Paga (Ads)"
            value={formatCurrency(paid.totals.commission)}
            subtext={`Gasto: ${formatCurrency(paid.totals.spend)} (ROI ${paid.totals.roas.toFixed(2)}x)`}
            icon={Filter}
            colorClass="bg-blue-500 text-blue-500"
          />
          <StatCard
            title="Comissão Orgânica"
            value={formatCurrency(organic.totals.commission)}
            subtext="Vendas sem tracking code"
            icon={TrendingUp}
            colorClass="bg-emerald-500 text-emerald-500"
          />
          <StatCard title="Volume de Vendas (GMV)" value={formatCurrency(global.gmv)} subtext="Valor bruto transacionado" icon={ShoppingCart} colorClass="bg-slate-400 text-slate-400" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {(viewMode === "overview" || viewMode === "paid") && (
              <Card className="p-6">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Performance Campanhas (Pago)</h3>
                    <p className="text-sm text-slate-500">Gasto vs. Comissão por campanha rastreada</p>
                  </div>
                </div>

                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={paid.campaigns.slice(0, 10)} margin={{ top: 0, right: 0, left: 0, bottom: 0 }} barGap={4}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => (v || "").substring(0, 10)} />
                      <Tooltip
                        cursor={{ fill: "#f8fafc" }}
                        contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                        formatter={(val) => formatCurrency(val)}
                      />
                      <Bar dataKey="spend" name="Gasto" fill="#1e293b" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="commission" name="Comissão" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {(viewMode === "overview" || viewMode === "paid") && (
              <Card className="overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-white">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2">
                    <Filter size={18} className="text-blue-500" /> Detalhes Tráfego Pago
                  </h3>

                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 text-slate-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="Filtrar..."
                      className="pl-8 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
                      <tr>
                        <th className="px-5 py-3">Campanha</th>
                        <th className="px-5 py-3 text-right">Gasto</th>
                        <th className="px-5 py-3 text-right">Comissão</th>
                        <th className="px-5 py-3 text-right">Lucro</th>
                        <th className="px-5 py-3 text-center">ROI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paid.campaigns
                        .filter((c) => (c.name || "").toLowerCase().includes(searchTerm.toLowerCase()))
                        .map((camp, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 transition-colors">
                            <td className="px-5 py-3">
                              <button type="button" onClick={() => setSelectedCampaign(camp)} className="text-left group focus:outline-none w-full">
                                <div className="font-medium text-slate-900 truncate max-w-[180px] text-xs md:text-sm group-hover:text-blue-600 group-hover:underline decoration-blue-600 underline-offset-2 transition-all">
                                  {camp.name}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono group-hover:text-blue-400">{camp.cleanId}</div>
                              </button>
                            </td>

                            <td className="px-5 py-3 text-right text-slate-600 tabular-nums text-xs md:text-sm">{formatCurrency(camp.spend)}</td>
                            <td className="px-5 py-3 text-right text-emerald-600 font-medium tabular-nums text-xs md:text-sm">{formatCurrency(camp.commission)}</td>
                            <td className={`px-5 py-3 text-right font-bold tabular-nums text-xs md:text-sm ${camp.profit >= 0 ? "text-blue-600" : "text-rose-600"}`}>
                              {formatCurrency(camp.profit)}
                            </td>
                            <td className="px-5 py-3 text-center">
                              {camp.spend > 0 ? (
                                <Badge color={camp.roas >= 2 ? "green" : camp.roas >= 1 ? "blue" : "red"}>{camp.roas.toFixed(2)}x</Badge>
                              ) : (
                                "-"
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {(viewMode === "overview" || viewMode === "paid") && paid.unattributed.length > 0 && (
              <Card className="overflow-hidden border-amber-200">
                <div className="p-5 border-b border-amber-100 flex justify-between items-center bg-amber-50">
                  <h3 className="font-bold text-amber-900 flex items-center gap-2">
                    <Link2Off size={18} className="text-amber-600" /> Sem atribuição META ADS
                  </h3>
                  <Badge color="amber">{paid.unattributed.length} ITENS</Badge>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-amber-50/50 text-amber-800 text-xs uppercase font-semibold">
                      <tr>
                        <th className="px-5 py-3">Sub_ID (Nome)</th>
                        <th className="px-5 py-3 text-right">Resultado (Comissão)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100">
                      {paid.unattributed.map((item, idx) => (
                        <tr key={idx} className="hover:bg-amber-50/30 transition-colors">
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => setSelectedCampaign(item)}
                              className="text-left font-medium text-slate-800 text-xs md:text-sm hover:text-amber-700 hover:underline decoration-amber-700 underline-offset-2 transition-all focus:outline-none w-full"
                            >
                              {item.name}
                            </button>
                          </td>
                          <td className="px-5 py-3 text-right font-bold text-slate-700 tabular-nums text-xs md:text-sm">{formatCurrency(item.commission)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-6">Composição de Receita</h3>

              <div className="h-48 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <RePieChart>
                    <Pie data={pieData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val)} />
                  </RePieChart>
                </ResponsiveContainer>

                <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
                  <span className="text-2xl font-bold text-slate-800">{formatCurrency(global.commission)}</span>
                  <span className="text-xs text-slate-400">Total</span>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-blue-500" />
                    Pago
                  </div>
                  <span className="font-semibold">{formatCurrency(paid.totals.commission)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-emerald-500" />
                    Orgânico
                  </div>
                  <span className="font-semibold">{formatCurrency(organic.totals.commission)}</span>
                </div>
              </div>
            </Card>

            <Card className="p-6 bg-slate-900 text-white border-none">
              <h3 className="font-bold text-lg mb-2">Status da Análise</h3>

              <div className="space-y-4 text-sm text-slate-300 mt-4">
                <div className="flex justify-between border-b border-slate-700 pb-2">
                  <span>Campanhas Rastreadas</span>
                  <span className="text-white font-mono">{paid.campaigns.length + paid.unattributed.length}</span>
                </div>
                <div className="flex justify-between border-b border-slate-700 pb-2">
                  <span>Vendas Orgânicas</span>
                  <span className="text-white font-mono">{organic.sales.length}</span>
                </div>
                <div className="flex justify-between pb-2">
                  <span>ROI Pago</span>
                  <span className={`font-bold ${paid.totals.roas < 1.5 ? "text-rose-400" : "text-emerald-400"}`}>
                    {paid.totals.roas.toFixed(2)}x
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
