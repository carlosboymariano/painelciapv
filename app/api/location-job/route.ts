import { canManageLocations } from '@/lib/manager-access';
import { runLocationStep } from '@/lib/location-job';
export async function POST(request:Request){
 // This Site is owner-private. Dispatch authenticates service callers; they have no visitor identity.
 // The worker can only fill empty points as approximate or reuse previously confirmed building points.
 // User-directed edits and definitive confirmations remain restricted by PATCH /api/inspections.
 if(request.headers.get('oai-authenticated-user-id')&&!canManageLocations(request.headers))return Response.json({error:'Acesso gerencial necessário.'},{status:403});
 try{const input=await request.json().catch(()=>({})) as {id?:number};if(input.id!==undefined&&(!Number.isInteger(input.id)||input.id<=0))return Response.json({error:'Registro inválido.'},{status:400});if(input.id!==undefined&&!canManageLocations(request.headers))return Response.json({error:'Acesso gerencial necessário.'},{status:403});return Response.json(await runLocationStep(input.id));}catch(error){return Response.json({error:error instanceof Error?error.message:'Não foi possível processar a fila.'},{status:503});}
}
