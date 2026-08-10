import type{HTMLAttributes}from'react';export function Card({className='',...p}:HTMLAttributes<HTMLElement>){return <section {...p} className={`card ${className}`}/>}
