import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";

function ChartCard({ title, empty, emptyText, children }) {
  return <section className="chart-card panel"><h3>{title}</h3>{empty ? <div className="empty-state"><p>{emptyText}</p></div> : <div className="chart-area">{children}</div>}</section>;
}

export default function DashboardCharts({ averages, districts, rates, t }) {
  return (
    <div className="charts-grid">
      <ChartCard title={t.avgByDept} empty={!averages.length} emptyText={t.noData}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={averages} margin={{ top: 8, right: 12, bottom: 24, left: -12 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="department" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="hours" name={t.responseTime} fill="#216b55" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t.complaintsDistrict} empty={!districts.length} emptyText={t.noData}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={districts} margin={{ top: 8, right: 12, bottom: 24, left: -12 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="district" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="count" name={t.reports} fill="#5086a2" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t.acceptedByDept} empty={!rates.length} emptyText={t.noData}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={rates} margin={{ top: 8, right: 12, bottom: 24, left: -12 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="department" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" /><YAxis domain={[0, 100]} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="rate" name={t.rate} fill="#c18d40" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t.complaintsDistrict} empty={!districts.length} emptyText={t.noData}>
        <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={districts} dataKey="count" nameKey="district" cx="50%" cy="48%" outerRadius={82} label={({ name }) => name} labelLine={false}>{districts.map((_, index) => <Cell key={index} fill={["#216b55", "#5086a2", "#c18d40", "#8b6aa2", "#d1784b", "#6a9c8b", "#7790b4", "#c36a78"][index % 8]} />)}</Pie><Tooltip /><Legend wrapperStyle={{ fontSize: "11px" }} /></PieChart></ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
