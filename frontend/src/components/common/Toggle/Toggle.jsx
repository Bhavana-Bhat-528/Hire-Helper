import './Toggle.css' 

export default function Toggle({ on, onClick }) 
{ 
    return <div className={`toggle ${on ? '' : 'off'}`} onClick= {onClick} /> 
}