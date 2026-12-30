import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home_2025 from "./Components/Home/Home_2025/Home_2025";
import Top3_2025 from "./Components/TOP/Top_2025/Top_2025";
import Top3_2026 from "./Components/TOP/Top_2026/Top_2026";
import Home_2026 from "./Components/Home/Home _2026/Home_2026";
import GameDashboard_2026 from "./Components/Graficos/Graficos_2026/GameDashboard_2026";
import GameDashboard_2025 from "./Components/Graficos/Graficos_2025/GameDashboard_2025";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home_2026 />} />
        <Route path="/top_2025" element={<Top3_2025 />} />
        <Route path="/top_2026" element={<Top3_2026 />} />
        <Route path="/Home_2025" element={<Home_2025 />} />
        <Route path="/dashboard_2026" element={<GameDashboard_2026 />}/>
        <Route path="/dashboard_2025" element={<GameDashboard_2025 />}/>
      </Routes>
    </Router>
  );
}

export default App;
