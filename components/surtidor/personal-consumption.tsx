import {UserRound} from "lucide-react";

type Props={litresLabel:string;costLabel:string;draws:number;unpriced:number};

export default function PersonalConsumption({litresLabel,costLabel,draws,unpriced}:Props){
  return <section className="card personal-consumption" aria-label="Mi consumo acumulado">
    <div className="personal-consumption-heading"><span className="icon-tile"><UserRound size={20}/></span><div><h2>Mi consumo acumulado</h2><p>{draws} {draws===1?"repostaje registrado":"repostajes registrados"}</p></div></div>
    <div className="personal-consumption-values">
      <div><small>Litros consumidos</small><strong>{litresLabel}</strong></div>
      <div className="personal-cost"><small>Importe acumulado</small><strong>{costLabel}</strong></div>
    </div>
    {unpriced>0&&<p className="hint">{unpriced} {unpriced===1?"repostaje sin importe":"repostajes sin importe"}; solo se suman los importes conocidos.</p>}
  </section>;
}
