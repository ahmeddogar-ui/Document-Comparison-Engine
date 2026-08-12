import Logo from '../assets/logo.png';

const Loader = () => 
{
    return (
        <div className = "loader flex flex-column items-start justify-center">
            <img src = {Logo} alt = "Logo"  style = {{width:'70px'}} />

            <h6 className = "p-0 mb-0 bg-transparent !text-[#ffffff]">
                Loading
                <span className = "dot"></span>
                <span className = "dot"></span>
                <span className = "dot"></span>
            </h6>
        </div>
    )
}

export default Loader;