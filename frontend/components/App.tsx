"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "drop", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "fundHouse", type: "function", stateMutability: "payable", inputs: [], outputs: [] },
  { name: "getMultipliers", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint16[9]" }] },
  { name: "minBet", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "houseBalance", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "totalDrops", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { name: "getDrop", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "player", type: "address" }, { name: "bet", type: "uint256" }, { name: "bucket", type: "uint8" }, { name: "payout", type: "uint256" }, { name: "path", type: "uint8[8]" }, { name: "at", type: "uint256" }] }] },
  { name: "owner", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

export default function App() {
  const { address, isConnected } = useAccount();
  const [bet, setBet] = useState("1");
  const { data: mults } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMultipliers" });
  const { data: house, refetch: rH } = useReadContract({ address: ADDR, abi: ABI, functionName: "houseBalance" });
  const { data: total, refetch: rT } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDrops" });
  const { data: owner } = useReadContract({ address: ADDR, abi: ABI, functionName: "owner" });
  const { data: last, refetch: rL } = useReadContract({ address: ADDR, abi: ABI, functionName: "getDrop", args: total && total > 0n ? [total - 1n] : undefined, query: { enabled: !!total && total > 0n } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rH(); rT(); rL(); reset(); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isOwner = address?.toLowerCase() === owner?.toLowerCase();
  const showResult = isSuccess && last && last.player.toLowerCase() === address?.toLowerCase();

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🔵</span><span className="font-bold text-lg">Arc Plinko</span><span className="text-xs bg-pink-500/20 text-pink-400 border border-pink-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} drops</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-md mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-pink-400 to-fuchsia-500 bg-clip-text text-transparent">Plinko 🔵</h1><p className="text-gray-400 text-sm mt-1">Drop the ball, land on a multiplier</p></div>
        {busy && <div className="text-center text-sm text-pink-400 bg-pink-500/10 border border-pink-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Dropping..."}</div>}
        {showResult && <div className={`text-center rounded-2xl p-5 border ${last.payout>0n&&mults&&Number(mults[last.bucket])>100?"bg-green-500/10 border-green-500/30":"bg-gray-800 border-gray-700"}`}><div className="text-2xl font-black text-pink-300">{mults?(Number(mults[last.bucket])/100)+"x":""}</div><div className={`font-bold ${last.payout>last.bet?"text-green-400":"text-gray-400"}`}>{last.payout>0n?`+${formatEther(last.payout)} USDC`:"0"}</div></div>}
        {mults && <div className="flex gap-1">{mults.map((m,i)=><div key={i} className={`flex-1 aspect-square rounded flex items-center justify-center text-[10px] font-bold ${Number(m)>=300?"bg-pink-500/30 text-pink-300":Number(m)<100?"bg-gray-800 text-gray-600":"bg-gray-800 text-pink-400"}`}>{Number(m)/100}x</div>)}</div>}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Bet (USDC)</label><div className="flex gap-2">{["1","5","10"].map(v=><button key={v} onClick={()=>setBet(v)} className={`flex-1 py-2 rounded-lg text-sm font-semibold border ${bet===v?"bg-pink-500 border-pink-500 text-white":"bg-gray-800 border-gray-700 text-gray-400"}`}>{v}</button>)}<input value={bet} onChange={e=>setBet(e.target.value)} type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none" /></div></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"drop",value:parseEther(bet||"0")})} disabled={!isConnected||busy} className="w-full py-4 font-bold text-lg rounded-xl bg-gradient-to-r from-pink-400 to-fuchsia-500 text-white hover:opacity-90 disabled:opacity-40">{!isConnected?"Connect Wallet":busy?"...":"🔵 Drop Ball"}</button>
        </div>
        <div className="text-center text-xs text-gray-500">House: {house?Number(formatEther(house)).toFixed(0):"0"} USDC</div>
        {isOwner && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"fundHouse",value:parseEther("100")})} disabled={busy} className="w-full py-2 bg-gray-800 text-gray-400 rounded-xl text-sm hover:bg-gray-700">Owner: fund house +100</button>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-pink-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
